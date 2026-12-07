import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import mongoose from 'mongoose';

import authRoutes from './routes/auth.js';
import checklistRoutes from './routes/checklists.js';
import connectionRoutes from './routes/connections.js';

const app = express();
const PORT = Number(process.env.PORT || 4000);
const MONGODB_URI =
  process.env.MONGODB_URI ||
  'mongodb+srv://srir42194_db_user:kirYKTEzHva3w4gk@cluster0.8xi9un2.mongodb.net/sk_purchase_app?retryWrites=true&w=majority';

let lastDbError = null;
let isConnecting = false;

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

// Strip MongoDB `$`-prefixed operator keys from incoming JSON bodies and queries to block NoSQL injection.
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

app.get('/api/health', (_req, res) => {
  const dbState = mongoose.connection.readyState;
  res.json({
    ok: true,
    dbState,
    dbConnected: dbState === 1,
    hasMongoUriInEnv: Boolean(process.env.MONGODB_URI),
    lastDbError,
    timestamp: Date.now(),
  });
});

function requireDatabase(_req, res, next) {
  if (mongoose.connection.readyState === 1) {
    return next();
  }
  return res.status(503).json({
    error:
      'MongoDB Atlas is not connected yet. Check that your current public IP (or 0.0.0.0/0) is whitelisted in MongoDB Atlas → Network Access. The server is retrying automatically.',
    dbState: mongoose.connection.readyState,
    details: lastDbError,
  });
}

app.use('/api/auth', requireDatabase, authRoutes);
app.use('/api/connections', requireDatabase, connectionRoutes);
app.use('/api/checklists', requireDatabase, checklistRoutes);

async function connectMongoWithRetry() {
  if (isConnecting || mongoose.connection.readyState === 1) return;
  isConnecting = true;
  try {
    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 8000,
      maxPoolSize: 10,
      minPoolSize: 2,
    });
    lastDbError = null;
    console.log('Connected to MongoDB Atlas');
  } catch (error) {
    lastDbError = error instanceof Error ? error.message : String(error);
    console.error('MongoDB Atlas connection failed (will retry in 15s):', lastDbError);
  } finally {
    isConnecting = false;
  }
}

mongoose.connection.on('disconnected', () => {
  console.warn('MongoDB Atlas disconnected; will retry...');
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`SK Store Planner API listening on http://0.0.0.0:${PORT}`);
  connectMongoWithRetry();
  setInterval(() => {
    if (mongoose.connection.readyState !== 1) {
      connectMongoWithRetry();
    }
  }, 15000);
});
