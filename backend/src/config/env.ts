import crypto from 'crypto';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const nodeEnv = process.env.NODE_ENV || 'development';

function resolveSecret(envKey: string): string {
  const value = process.env[envKey]?.trim();
  if (value) {
    return value;
  }
  if (nodeEnv === 'production') {
    throw new Error(
      `[Security Config] Missing required environment variable ${envKey} in production mode.`
    );
  }
  // Ephemeral runtime secret for local dev/test when .env omits it
  return crypto.randomBytes(32).toString('hex');
}

export const env = {
  nodeEnv,
  port: Number(process.env.PORT || 4000),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  databaseUrl: process.env.DATABASE_URL,
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    database: process.env.DB_NAME || 'stadiumx',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
  },
  jwtSecret: resolveSecret('JWT_SECRET'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  qrSigningSecret: resolveSecret('QR_SIGNING_SECRET'),
  bcryptRounds: Number(process.env.BCRYPT_ROUNDS || 10),
  holdDurationMinutes: Number(process.env.HOLD_DURATION_MINUTES || 8),
  serviceFeeRate: Number(process.env.SERVICE_FEE_RATE || 0.06),
  demoMode: process.env.DEMO_MODE === 'true' || nodeEnv === 'test',
};
