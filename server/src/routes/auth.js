import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';

import { getJwtSecret, requireAuth, signAuthToken } from '../middleware/auth.js';
import { OtpCode } from '../models/OtpCode.js';
import { User } from '../models/User.js';
import { sendOtpEmail } from '../utils/mailer.js';

const router = Router();

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const BCRYPT_ROUNDS = 12;

// In-memory sliding-window rate limiter to protect OTP & auth endpoints from brute force / spam.
const rateBuckets = new Map();

function createRateLimiter({ windowMs, max, keyPrefix, message }) {
  return (req, res, next) => {
    const now = Date.now();
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const key = `${keyPrefix}:${ip}`;
    const cutoff = now - windowMs;

    let timestamps = rateBuckets.get(key);
    if (!timestamps) {
      timestamps = [];
    } else {
      timestamps = timestamps.filter((t) => t > cutoff);
    }

    if (timestamps.length >= max) {
      return res.status(429).json({
        error: message || 'Too many requests. Please wait a few minutes before trying again.',
      });
    }

    timestamps.push(now);
    rateBuckets.set(key, timestamps);

    // Opportunistic cleanup so map stays bounded
    if (rateBuckets.size > 2000) {
      for (const [bucketKey, list] of rateBuckets.entries()) {
        if (list.length === 0 || list[list.length - 1] <= cutoff) {
          rateBuckets.delete(bucketKey);
        }
      }
    }

    next();
  };
}

const otpRequestLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 8,
  keyPrefix: 'otp-req',
  message: 'Too many OTP requests. Please wait a few minutes before requesting another code.',
});

const authVerifyLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 15,
  keyPrefix: 'auth-verify',
  message: 'Too many verification or sign-in attempts. Please wait a few minutes and try again.',
});

function safeString(raw) {
  return typeof raw === 'string' ? raw : '';
}

function normalizeCountryCode(raw) {
  const digits = safeString(raw || '+91').replace(/\D/g, '');
  return digits ? `+${digits}` : '+91';
}

function normalizePhoneNumber(raw) {
  return safeString(raw).replace(/\D/g, '');
}

const COUNTRY_PHONE_RULES = {
  '+91': { min: 10, max: 10, name: 'India' },
  '+1': { min: 10, max: 10, name: 'US/Canada' },
  '+44': { min: 10, max: 10, name: 'UK' },
  '+971': { min: 9, max: 9, name: 'UAE' },
  '+65': { min: 8, max: 8, name: 'Singapore' },
  '+60': { min: 9, max: 10, name: 'Malaysia' },
  '+966': { min: 9, max: 9, name: 'Saudi Arabia' },
  '+61': { min: 9, max: 9, name: 'Australia' },
  '+94': { min: 9, max: 9, name: 'Sri Lanka' },
  '+880': { min: 10, max: 10, name: 'Bangladesh' },
  '+977': { min: 10, max: 10, name: 'Nepal' },
  '+49': { min: 10, max: 11, name: 'Germany' },
  '+33': { min: 9, max: 9, name: 'France' },
  '+81': { min: 10, max: 10, name: 'Japan' },
};

function validateCountryPhoneNumber(countryCode, phoneNumber) {
  const rule = COUNTRY_PHONE_RULES[countryCode];
  if (rule) {
    if (phoneNumber.length < rule.min || phoneNumber.length > rule.max) {
      const reqText =
        rule.min === rule.max ? `exactly ${rule.min} digits` : `${rule.min}-${rule.max} digits`;
      return `Phone number for ${rule.name} (${countryCode}) must be ${reqText}.`;
    }
    return null;
  }
  if (phoneNumber.length < 7 || phoneNumber.length > 15) {
    return 'Please enter a valid phone number (7-15 digits).';
  }
  return null;
}

function normalizeEmail(raw) {
  return safeString(raw).trim().toLowerCase();
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function hashOtpWithSalt(otp, salt, emailKey, purpose) {
  const hmacKey = crypto
    .createHash('sha256')
    .update(`otp-hmac:${getJwtSecret()}`)
    .digest();
  return crypto
    .createHmac('sha256', hmacKey)
    .update(`${salt}:${emailKey}:${purpose}:${String(otp).trim()}`)
    .digest('hex');
}

function constantTimeHexEqual(aHex, bHex) {
  if (typeof aHex !== 'string' || typeof bHex !== 'string' || aHex.length !== bHex.length) {
    return false;
  }
  try {
    return crypto.timingSafeEqual(Buffer.from(aHex, 'hex'), Buffer.from(bHex, 'hex'));
  } catch {
    return false;
  }
}

async function generateUniqueUserCode() {
  for (let attempt = 0; attempt < 15; attempt++) {
    let suffix = '';
    for (let i = 0; i < 6; i++) {
      suffix += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
    }
    const candidate = `SK-${suffix}`;
    const existing = await User.exists({ userCode: candidate });
    if (!existing) return candidate;
  }
  return `SK-${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

async function createAndSendEmailOtp(emailKey, purpose) {
  const otp = String(crypto.randomInt(100000, 999999));
  const salt = crypto.randomBytes(16).toString('hex');
  const codeHash = hashOtpWithSalt(otp, salt, emailKey, purpose);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await OtpCode.deleteMany({ emailKey, purpose });
  await OtpCode.create({
    emailKey,
    purpose,
    salt,
    codeHash,
    expiresAt,
  });

  const mailResult = await sendOtpEmail(emailKey, otp, purpose);
  return {
    otp,
    mode: mailResult.mode,
    previewUrl: mailResult.previewUrl,
  };
}

async function verifyStoredEmailOtp(emailKey, purpose, otpInput) {
  const record = await OtpCode.findOne({ emailKey, purpose }).sort({ createdAt: -1 });
  if (!record || !record.salt) {
    return { ok: false, error: 'OTP expired or not requested. Please request a new OTP.' };
  }
  if (record.expiresAt.getTime() < Date.now()) {
    await OtpCode.deleteOne({ _id: record._id });
    return { ok: false, error: 'OTP has expired. Please request a new code.' };
  }
  if (record.attempts >= 5) {
    return { ok: false, error: 'Too many invalid attempts. Please request a new OTP.' };
  }

  const incomingHash = hashOtpWithSalt(safeString(otpInput), record.salt, emailKey, purpose);
  if (!constantTimeHexEqual(incomingHash, record.codeHash)) {
    record.attempts += 1;
    await record.save();
    return { ok: false, error: 'Invalid OTP code. Please check your email and try again.' };
  }

  await OtpCode.deleteMany({ emailKey, purpose });
  return { ok: true };
}

router.post('/request-otp', otpRequestLimiter, async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const name = safeString(req.body.name).trim();
    const countryCode = normalizeCountryCode(req.body.countryCode);
    const phoneNumber = normalizePhoneNumber(req.body.phoneNumber);
    const password = safeString(req.body.password);

    if (!name) {
      return res.status(400).json({ error: 'Full name is required.' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    const phoneError = validateCountryPhoneNumber(countryCode, phoneNumber);
    if (phoneError) {
      return res.status(400).json({ error: phoneError });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const fullPhone = `${countryCode}${phoneNumber}`;
    const [existingEmail, existingPhone] = await Promise.all([
      User.exists({ email }),
      User.exists({ fullPhone }),
    ]);

    if (existingEmail) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }
    if (existingPhone) {
      return res.status(409).json({ error: 'An account with this phone number already exists.' });
    }

    const sent = await createAndSendEmailOtp(email, 'register');
    return res.json({
      ok: true,
      email,
      emailMode: sent.mode,
      previewUrl: sent.previewUrl,
      devOtp: sent.mode === 'test' ? sent.otp : undefined,
      message:
        sent.mode === 'smtp'
          ? `Verification OTP sent to ${email}`
          : `Test email preview ready for ${email}`,
    });
  } catch (err) {
    console.error('request-otp error:', err);
    return res.status(500).json({
      error: `Failed to send verification email: ${err instanceof Error ? err.message : 'Mail service error'}`,
    });
  }
});

router.post('/verify-otp-register', authVerifyLimiter, async (req, res) => {
  try {
    const name = safeString(req.body.name).trim();
    const shopName = safeString(req.body.shopName).trim();
    const email = normalizeEmail(req.body.email);
    const countryCode = normalizeCountryCode(req.body.countryCode);
    const phoneNumber = normalizePhoneNumber(req.body.phoneNumber);
    const password = safeString(req.body.password);
    const otp = safeString(req.body.otp).trim();

    const phoneError = validateCountryPhoneNumber(countryCode, phoneNumber);
    if (!name || !isValidEmail(email) || phoneError || password.length < 6 || !otp) {
      return res.status(400).json({
        error: phoneError || 'All registration fields and email OTP are required.',
      });
    }

    const check = await verifyStoredEmailOtp(email, 'register', otp);
    if (!check.ok) {
      return res.status(400).json({ error: check.error });
    }

    const fullPhone = `${countryCode}${phoneNumber}`;
    const [existingEmail, existingPhone] = await Promise.all([
      User.exists({ email }),
      User.exists({ fullPhone }),
    ]);
    if (existingEmail) {
      return res.status(409).json({ error: 'Email is already registered.' });
    }
    if (existingPhone) {
      return res.status(409).json({ error: 'Phone number is already registered.' });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const userCode = await generateUniqueUserCode();

    const user = await User.create({
      userCode,
      name,
      shopName,
      email,
      emailVerified: true,
      countryCode,
      phoneNumber,
      fullPhone,
      phoneVerified: false,
      passwordHash,
      profilePhoto: null,
    });

    const token = signAuthToken(user._id);
    return res.status(201).json({
      token,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    console.error('verify-otp-register error:', err);
    return res.status(500).json({ error: 'Failed to complete registration.' });
  }
});

router.post('/login', authVerifyLimiter, async (req, res) => {
  try {
    const identifier = safeString(req.body.identifier).trim();
    const password = safeString(req.body.password);

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Please enter email/ID/phone and password.' });
    }

    const lower = identifier.toLowerCase();
    const upper = identifier.toUpperCase();
    const digitsOnly = identifier.replace(/\D/g, '');

    const queryOr = [{ email: lower }, { userCode: upper }, { fullPhone: identifier }];
    if (digitsOnly.length >= 6) {
      queryOr.push({ phoneNumber: digitsOnly });
    }

    const user = await User.findOne({ $or: queryOr });
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials. Account not found.' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Incorrect password.' });
    }

    const token = signAuthToken(user._id);
    return res.json({
      token,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    console.error('login error:', err);
    return res.status(500).json({ error: 'Login failed.' });
  }
});

router.post('/request-login-otp', otpRequestLimiter, async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    const user = await User.findOne({ email }).select('_id').lean();
    if (!user) {
      return res.status(404).json({ error: 'No account found with that email address.' });
    }

    const sent = await createAndSendEmailOtp(email, 'login');
    return res.json({
      ok: true,
      email,
      emailMode: sent.mode,
      previewUrl: sent.previewUrl,
      devOtp: sent.mode === 'test' ? sent.otp : undefined,
      message:
        sent.mode === 'smtp'
          ? `Login OTP sent to ${email}`
          : `Test email preview ready for ${email}`,
    });
  } catch (err) {
    console.error('request-login-otp error:', err);
    return res.status(500).json({
      error: `Failed to send login OTP email: ${err instanceof Error ? err.message : 'Mail service error'}`,
    });
  }
});

router.post('/verify-login-otp', authVerifyLimiter, async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const otp = safeString(req.body.otp).trim();
    if (!isValidEmail(email) || !otp) {
      return res.status(400).json({ error: 'Email and 6-digit OTP are required.' });
    }

    const check = await verifyStoredEmailOtp(email, 'login', otp);
    if (!check.ok) {
      return res.status(400).json({ error: check.error });
    }

    const user = await User.findOne({ email }).select('-passwordHash');
    if (!user) {
      return res.status(404).json({ error: 'Account not found.' });
    }

    if (!user.emailVerified) {
      user.emailVerified = true;
      await user.save();
    }

    const token = signAuthToken(user._id);
    return res.json({
      token,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    console.error('verify-login-otp error:', err);
    return res.status(500).json({ error: 'Failed to verify login OTP.' });
  }
});

router.post('/forgot-password-otp', otpRequestLimiter, async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    const user = await User.findOne({ email }).select('_id').lean();
    if (!user) {
      return res.status(404).json({ error: 'No account found with that email address.' });
    }

    const sent = await createAndSendEmailOtp(email, 'forgot_password');
    return res.json({
      ok: true,
      email,
      emailMode: sent.mode,
      previewUrl: sent.previewUrl,
      devOtp: sent.mode === 'test' ? sent.otp : undefined,
      message:
        sent.mode === 'smtp'
          ? `Password reset OTP sent to ${email}`
          : `Test email preview ready for ${email}`,
    });
  } catch (err) {
    console.error('forgot-password-otp error:', err);
    return res.status(500).json({
      error: `Failed to send password reset email: ${err instanceof Error ? err.message : 'Mail service error'}`,
    });
  }
});

router.post('/reset-password', authVerifyLimiter, async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const otp = safeString(req.body.otp).trim();
    const newPassword = safeString(req.body.newPassword);

    if (!isValidEmail(email) || !otp) {
      return res.status(400).json({ error: 'Email and 6-digit OTP are required.' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters.' });
    }

    const check = await verifyStoredEmailOtp(email, 'forgot_password', otp);
    if (!check.ok) {
      return res.status(400).json({ error: check.error });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ error: 'Account not found.' });
    }

    user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    user.emailVerified = true;
    await user.save();

    return res.json({
      ok: true,
      message: 'Password updated successfully. You can now sign in with your new password.',
    });
  } catch (err) {
    console.error('reset-password error:', err);
    return res.status(500).json({ error: 'Failed to reset password.' });
  }
});

router.get('/me', requireAuth, async (req, res) => {
  return res.json({ user: req.user.toSafeJSON() });
});

router.post('/send-email-otp', requireAuth, otpRequestLimiter, async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email || req.user.email);
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    const conflict = await User.exists({ email, _id: { $ne: req.user._id } });
    if (conflict) {
      return res.status(409).json({ error: 'This email is already linked to another account.' });
    }

    const sent = await createAndSendEmailOtp(email, 'verify_email');
    return res.json({
      ok: true,
      email,
      emailMode: sent.mode,
      previewUrl: sent.previewUrl,
      devOtp: sent.mode === 'test' ? sent.otp : undefined,
      message:
        sent.mode === 'smtp'
          ? `Verification OTP sent to ${email}`
          : `Test email preview ready for ${email}`,
    });
  } catch (err) {
    console.error('send-email-otp error:', err);
    return res.status(500).json({
      error: `Failed to send verification email: ${err instanceof Error ? err.message : 'Mail service error'}`,
    });
  }
});

router.post('/verify-email-otp', requireAuth, authVerifyLimiter, async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email || req.user.email);
    const otp = safeString(req.body.otp).trim();

    if (!isValidEmail(email) || !otp) {
      return res.status(400).json({ error: 'Email and 6-digit OTP are required.' });
    }

    const conflict = await User.exists({ email, _id: { $ne: req.user._id } });
    if (conflict) {
      return res.status(409).json({ error: 'This email is already linked to another account.' });
    }

    const check = await verifyStoredEmailOtp(email, 'verify_email', otp);
    if (!check.ok) {
      return res.status(400).json({ error: check.error });
    }

    req.user.email = email;
    req.user.emailVerified = true;
    await req.user.save();

    return res.json({
      user: req.user.toSafeJSON(),
      message: 'Email address verified successfully.',
    });
  } catch (err) {
    console.error('verify-email-otp error:', err);
    return res.status(500).json({ error: 'Failed to verify email OTP.' });
  }
});

router.patch('/profile', requireAuth, async (req, res) => {
  try {
    const { name, shopName, email, countryCode, phoneNumber, profilePhoto } = req.body;

    if (typeof name === 'string') {
      const trimmed = name.trim();
      if (!trimmed) {
        return res.status(400).json({ error: 'Name cannot be empty.' });
      }
      req.user.name = trimmed;
    }

    if (typeof shopName === 'string') {
      req.user.shopName = shopName.trim();
    }

    if (typeof email === 'string') {
      const lowerEmail = normalizeEmail(email);
      if (!isValidEmail(lowerEmail)) {
        return res.status(400).json({ error: 'Please provide a valid email address.' });
      }
      if (lowerEmail !== req.user.email) {
        const conflict = await User.exists({ email: lowerEmail, _id: { $ne: req.user._id } });
        if (conflict) {
          return res.status(409).json({ error: 'Email is already in use by another account.' });
        }
        req.user.email = lowerEmail;
        req.user.emailVerified = false;
      }
    }

    if (typeof countryCode === 'string' || typeof phoneNumber === 'string') {
      const nextCc = normalizeCountryCode(
        typeof countryCode === 'string' ? countryCode : req.user.countryCode
      );
      const nextNum = normalizePhoneNumber(
        typeof phoneNumber === 'string' ? phoneNumber : req.user.phoneNumber
      );
      const phoneError = validateCountryPhoneNumber(nextCc, nextNum);
      if (phoneError) {
        return res.status(400).json({ error: phoneError });
      }
      const nextFull = `${nextCc}${nextNum}`;
      if (nextFull !== req.user.fullPhone) {
        const conflict = await User.exists({ fullPhone: nextFull, _id: { $ne: req.user._id } });
        if (conflict) {
          return res.status(409).json({ error: 'Phone number is already registered.' });
        }
        req.user.countryCode = nextCc;
        req.user.phoneNumber = nextNum;
        req.user.fullPhone = nextFull;
      }
    }

    if (profilePhoto === null || typeof profilePhoto === 'string') {
      req.user.profilePhoto = profilePhoto;
    }

    await req.user.save();
    return res.json({ user: req.user.toSafeJSON() });
  } catch (err) {
    console.error('update profile error:', err);
    return res.status(500).json({ error: 'Failed to update profile.' });
  }
});

export default router;
