import nodemailer from 'nodemailer';

let cachedSmtpBundle = null;
let cachedSmtpSignature = '';
let cachedEtherealTransport = null;

export function hasConfiguredSmtp() {
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.replace(/\s+/g, '');
  return Boolean(process.env.SMTP_HOST?.trim() && user && pass);
}

async function getTransporter() {
  if (hasConfiguredSmtp()) {
    const host = process.env.SMTP_HOST.trim();
    const port = Number(process.env.SMTP_PORT || 465);
    const secure =
      process.env.SMTP_SECURE !== undefined
        ? process.env.SMTP_SECURE === 'true'
        : port === 465;

    const smtpUser = process.env.SMTP_USER.trim();
    const smtpPass = process.env.SMTP_PASS.replace(/\s+/g, '');
    const from = process.env.SMTP_FROM?.trim() || `"SK Store Planner" <${smtpUser}>`;
    const signature = `${host}:${port}:${secure}:${smtpUser}:${smtpPass}:${from}`;

    if (cachedSmtpBundle && cachedSmtpSignature === signature) {
      return cachedSmtpBundle;
    }

    cachedSmtpSignature = signature;
    cachedSmtpBundle = {
      mode: 'smtp',
      from,
      transporter: nodemailer.createTransport({
        host,
        port,
        secure,
        pool: true,
        maxConnections: 3,
        maxMessages: 50,
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      }),
    };

    return cachedSmtpBundle;
  }

  if (!cachedEtherealTransport) {
    const testAccount = await nodemailer.createTestAccount();
    cachedEtherealTransport = {
      mode: 'test',
      from: `"SK Store Planner" <${testAccount.user}>`,
      transporter: nodemailer.createTransport({
        host: testAccount.smtp.host,
        port: testAccount.smtp.port,
        secure: testAccount.smtp.secure,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass,
        },
      }),
    };
  }

  return cachedEtherealTransport;
}

export async function sendOtpEmail(toEmail, otp, purpose) {
  const subjectMap = {
    register: 'Verify your email for SK Store Planner',
    login: 'Your SK Store Planner Sign-In OTP',
    verify_email: 'Verify your email address — SK Store Planner',
    forgot_password: 'Reset your SK Store Planner password',
  };

  const titleMap = {
    register: 'Complete Your Registration',
    login: 'Sign In Verification Code',
    verify_email: 'Verify Your Email Address',
    forgot_password: 'Password Reset Verification Code',
  };

  const subject = subjectMap[purpose] || 'Your SK Store Planner Verification Code';
  const heading = titleMap[purpose] || 'Verification Code';

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; background: #F2F5F9; border-radius: 12px; border: 1px solid #DCE3EE;">
      <h2 style="color: #2563EB; margin: 0 0 6px;">SK Store Planner</h2>
      <p style="color: #0F172A; font-size: 15px; font-weight: 700; margin: 0 0 14px;">${heading}</p>
      <p style="color: #475569; font-size: 14px; line-height: 20px; margin: 0 0 18px;">
        Enter the 6-digit verification code below in the app. This code expires in 10 minutes.
      </p>
      <div style="background: #FFFFFF; border: 1.5px solid #2563EB; border-radius: 10px; padding: 16px; text-align: center; margin-bottom: 18px;">
        <span style="font-size: 28px; font-weight: 800; letter-spacing: 6px; color: #2563EB;">${otp}</span>
      </div>
      <p style="color: #64748B; font-size: 12px; margin: 0;">
        If you did not request this code, you can safely ignore this email.
      </p>
    </div>
  `;

  const text = `SK Store Planner — ${heading}\n\nYour 6-digit verification code is: ${otp}\nThis code expires in 10 minutes.`;

  if (hasConfiguredSmtp()) {
    const { transporter, from } = await getTransporter();
    try {
      await transporter.sendMail({
        from,
        to: toEmail,
        subject,
        text,
        html,
      });
      console.log(`[SMTP:sent] ${purpose} -> ${toEmail}`);
      return { mode: 'smtp', previewUrl: null };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('535') || msg.includes('BadCredentials') || msg.includes('EAUTH')) {
        throw new Error(
          `Gmail SMTP rejected login for ${process.env.SMTP_USER}. Verify SMTP_USER matches the exact Gmail account that generated the App Password in server/.env.`
        );
      }
      throw err;
    }
  }

  try {
    const { transporter, from } = await getTransporter();
    const info = await transporter.sendMail({
      from,
      to: toEmail,
      subject,
      text,
      html,
    });
    const previewUrl = nodemailer.getTestMessageUrl(info) || null;
    console.log(`[SMTP:ethereal] ${purpose} -> ${toEmail} | OTP=${otp} | Preview=${previewUrl}`);
    return { mode: 'test', previewUrl };
  } catch (err) {
    console.warn(`[SMTP:fallback] Could not reach Ethereal SMTP (${err.message}). OTP=${otp}`);
    return { mode: 'test', previewUrl: null };
  }
}
