import express from 'express';
import { createRequire } from 'node:module';
import type { RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';import cors from 'cors';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import morgan from 'morgan';
import { env, sessionCookieOptions } from './config/env.js';
import { connectDatabase } from './config/database.js';
import { ensureBootstrapAdmin } from './services/bootstrap.js';
import { requestContext, originAndCsrfGuard } from './middleware/security.js';
import authRoutes from './routes/auth.js';
import vaultRoutes from './routes/vault.js';
import itemRoutes from './routes/items.js';
import fileRoutes from './routes/files.js';
import securityRoutes from './routes/security.js';
import adminRoutes from './routes/admin.js';
const require = createRequire(import.meta.url);

const helmet = require('helmet') as (
  options?: unknown
) => RequestHandler;
const app = express();
app.disable('x-powered-by');
if (env.isProduction) app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: {
      policy: env.isProduction ? 'cross-origin' : 'same-site',
    },
  })
);
app.use(
  cors({
    origin: env.frontendUrl,
    credentials: true,
    allowedHeaders: ['Content-Type', 'X-Requested-With'],
    exposedHeaders: ['X-VaultX-Encrypted-Metadata'],
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(morgan(env.isProduction ? 'combined' : 'dev'));
app.use(requestContext);
app.use(session({
  name: 'vaultx.sid',
  secret: env.sessionSecret,
  resave: false,
  saveUninitialized: false,
  rolling: true,
  store: MongoStore.create({ mongoUrl: env.mongoUri, collectionName: 'sessions', ttl: 7 * 24 * 60 * 60 }),
  cookie: sessionCookieOptions,
}));
app.use(originAndCsrfGuard);

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 500,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many requests. Try again later.' }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Try again later.' }
});
app.get('/', (_req, res) => res.json({ status: 'ok', service: 'VaultX API' }));
app.use('/api', apiLimiter, (_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
app.get('/api/health', (_req, res) => res.json({ status: 'ok', service: 'VaultX API', time: new Date().toISOString() }));
app.use('/api', async (_req, _res, next) => {
  try {
    await connectDatabase();
    await ensureBootstrapAdmin();
    next();
  } catch (error) {
    next(error);
  }
});
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/vault', vaultRoutes);
app.use('/api/items', itemRoutes);
app.use('/api/files', fileRoutes);
app.use('/api/security', securityRoutes);
app.use('/api/admin', adminRoutes);

app.use((_req, res) => res.status(404).json({ error: 'Endpoint not found.' }));

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(error);
  const message = error instanceof Error ? error.message : 'Unexpected server error.';
  if (message.includes('File too large')) return res.status(413).json({ error: 'File exceeds the upload size limit.' });
  res.status(500).json({ error: env.isProduction ? 'Unexpected server error.' : message });
});

export default app;
