import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import mongoose from 'mongoose';

import authRoutes from './routes/auth.js';
import checklistRoutes from './routes/checklists.js';
import connectionRoutes from './routes/connections.js';
import { getMailTransportStatus } from './utils/mailer.js';

const app = express();
const PORT = Number(process.env.PORT || 4000);
const MONGODB_URI = process.env.MONGODB_URI?.trim() || '';

let lastDbError = null;
let isConnecting = false;
const isVercel = Boolean(process.env.VERCEL);

mongoose.set('bufferCommands', false);

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Strip `$`-prefixed operator keys from incoming JSON bodies and queries to block query injection.
function stripDollarKeys(value) {
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      value[i] = stripDollarKeys(value[i]);
    }
    return value;
  }
  if (value && typeof value === 'object') {
    for (const key of Object.keys(value)) {
      if (key.startsWith('$') || key === '__proto__' || key === 'constructor') {
        delete value[key];
      } else {
        value[key] = stripDollarKeys(value[key]);
      }
    }
  }
  return value;
}

app.use((req, _res, next) => {
  if (req.body && typeof req.body === 'object') {
    stripDollarKeys(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    stripDollarKeys(req.query);
  }
  next();
});

app.get('/', (_req, res) => {
  res.json({
    ok: true,
    service: 'GCP-2.0 API',
    dbConnected: mongoose.connection.readyState === 1,
  });
});

async function ensureDatabaseConnected() {
  if (mongoose.connection.readyState === 1) {
    return true;
  }
  if (!MONGODB_URI) {
    lastDbError = 'MONGODB_URI environment variable is not configured.';
    console.error(lastDbError);
    return false;
  }
  if (globalThis.__gcpMongoosePromise) {
    try {
      await globalThis.__gcpMongoosePromise;
      return mongoose.connection.readyState === 1;
    } catch {
      return false;
    }
  }

  isConnecting = true;
  globalThis.__gcpMongoosePromise = mongoose
    .connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 8000,
      maxPoolSize: isVercel ? 5 : 10,
      minPoolSize: isVercel ? 0 : 2,
    })
    .then(() => {
      lastDbError = null;
      console.log('Connected to database');
    })
    .catch((error) => {
      lastDbError = error instanceof Error ? error.message : String(error);
      console.error('Database connection failed:', lastDbError);
      throw error;
    })
    .finally(() => {
      isConnecting = false;
      globalThis.__gcpMongoosePromise = null;
    });

  try {
    await globalThis.__gcpMongoosePromise;
    return mongoose.connection.readyState === 1;
  } catch {
    return false;
  }
}

app.get('/api/health', async (_req, res) => {
  if (isVercel && mongoose.connection.readyState !== 1) {
    await ensureDatabaseConnected();
  }
  const dbState = mongoose.connection.readyState;
  const mailStatus = getMailTransportStatus();
  res.json({
    ok: true,
    service: 'GCP-2.0 API',
    dbState,
    dbConnected: dbState === 1,
    emailConfigured: mailStatus.configured,
    emailProvider: mailStatus.provider,
    timestamp: Date.now(),
  });
});

async function requireDatabase(_req, res, next) {
  if (mongoose.connection.readyState === 1) {
    return next();
  }
  if (await ensureDatabaseConnected()) {
    return next();
  }
  return res.status(503).json({
    error: 'Database service is temporarily unavailable. Please try again in a few seconds.',
    dbState: mongoose.connection.readyState,
  });
}

app.use('/api/auth', requireDatabase, authRoutes);
app.use('/api/connections', requireDatabase, connectionRoutes);
app.use('/api/checklists', requireDatabase, checklistRoutes);

mongoose.connection.on('disconnected', () => {
  console.warn('Database disconnected; will reconnect on demand...');
});

if (!isVercel) {
  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`GCP-2.0 API listening on http://0.0.0.0:${PORT}`);
    ensureDatabaseConnected();
  });

  const retryInterval = setInterval(() => {
    if (mongoose.connection.readyState !== 1 && !isConnecting) {
      ensureDatabaseConnected();
    }
  }, 15000);

  function shutdown(signal) {
    console.log(`Received ${signal}; shutting down GCP-2.0 API...`);
    clearInterval(retryInterval);
    server.close(async () => {
      await mongoose.disconnect().catch(() => {});
      process.exit(0);
    });
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

export default app;
