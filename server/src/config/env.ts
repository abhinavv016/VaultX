import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(currentDir, '../../.env') });

export interface TigrisEnvConfig {
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  endpoint: string;
  region: string;
}

export interface EnvConfig {
  nodeEnv: 'development' | 'production' | 'test';
  port: number;
  clientUrl: string;
  apiPrefix: string;
  databaseUrl: string;
  clerkPublishableKey: string;
  clerkSecretKey: string;
  clerkJwtKey: string;
  tigris: TigrisEnvConfig;
}

const requireEnv = (name: string): string => {
  const value = process.env[name];
  if (!value || value.trim().length === 0) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
};

const parsePort = (rawPort: string | undefined, fallback: number): number => {
  if (!rawPort) return fallback;
  const parsed = Number.parseInt(rawPort, 10);
  if (Number.isNaN(parsed) || parsed <= 0 || parsed > 65535) {
    throw new Error(`Invalid PORT environment variable: "${rawPort}"`);
  }
  return parsed;
};

const parseNodeEnv = (rawEnv: string | undefined): EnvConfig['nodeEnv'] => {
  if (rawEnv === 'production' || rawEnv === 'test') {
    return rawEnv;
  }
  return 'development';
};

export const env: EnvConfig = {
  nodeEnv: parseNodeEnv(process.env.NODE_ENV),
  port: parsePort(process.env.PORT, 5001),
  clientUrl: process.env.CLIENT_URL ?? 'http://localhost:5173',
  apiPrefix: process.env.API_PREFIX ?? '/api',
  databaseUrl: requireEnv('DATABASE_URL'),
  clerkPublishableKey: process.env.CLERK_PUBLISHABLE_KEY ?? '',
  clerkSecretKey: process.env.CLERK_SECRET_KEY ?? '',
  clerkJwtKey: process.env.CLERK_JWT_KEY ?? '',
  tigris: {
    accessKeyId: process.env.TIGRIS_ACCESS_KEY_ID ?? '',
    secretAccessKey: process.env.TIGRIS_SECRET_ACCESS_KEY ?? '',
    bucketName: process.env.TIGRIS_BUCKET_NAME ?? '',
    endpoint: process.env.TIGRIS_ENDPOINT ?? 'https://fly.storage.tigris.dev',
    region: 'auto',
  },
};
