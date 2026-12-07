import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { User } from '../models/User.js';

let ephemeralDevSecret = null;

export function getJwtSecret() {
  const configured = process.env.JWT_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (!ephemeralDevSecret) {
    console.warn(
      '[SECURITY WARNING] JWT_SECRET is missing or too short in server/.env. Using ephemeral secret.'
    );
    ephemeralDevSecret = crypto.randomBytes(32).toString('hex');
  }
  return ephemeralDevSecret;
}

export function signAuthToken(userId) {
  return jwt.sign({ userId: String(userId) }, getJwtSecret(), {
    algorithm: 'HS256',
    expiresIn: '30d',
  });
}

export async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const payload = jwt.verify(token, getJwtSecret(), {
      algorithms: ['HS256'],
    });

    if (
      !payload ||
      typeof payload !== 'object' ||
      typeof payload.userId !== 'string' ||
      !mongoose.isValidObjectId(payload.userId)
    ) {
      return res.status(401).json({ error: 'Invalid session token payload' });
    }

    const user = await User.findById(payload.userId).select('-passwordHash');
    if (!user) {
      return res.status(401).json({ error: 'User account not found' });
    }

    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session token' });
  }
}
