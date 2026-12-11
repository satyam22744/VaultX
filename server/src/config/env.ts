import dotenv from 'dotenv';
dotenv.config();

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

const nodeEnv = process.env.NODE_ENV ?? 'development';

export const env = {
  nodeEnv,
  port: Number(process.env.PORT ?? 4000),
  mongoUri: required('MONGO_URI', 'mongodb://127.0.0.1:27017/vaultx'),
  sessionSecret: required('SESSION_SECRET', nodeEnv === 'production' ? undefined : 'local-development-only-change-this-session-secret'),
  frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:5173',
  mfaEncryptionKey: process.env.MFA_ENCRYPTION_KEY ?? '',
  bootstrapAdminEmail: process.env.BOOTSTRAP_ADMIN_EMAIL ?? '',
  bootstrapAdminPassword: process.env.BOOTSTRAP_ADMIN_PASSWORD ?? '',
  maxFileBytes: Number(process.env.MAX_FILE_BYTES ?? 15 * 1024 * 1024),
  isProduction: (process.env.NODE_ENV ?? 'development') === 'production',
};

if (env.isProduction && env.sessionSecret.length < 32) {
  throw new Error('SESSION_SECRET must be at least 32 characters in production.');
}
