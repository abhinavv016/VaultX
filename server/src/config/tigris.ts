import { S3Client } from '@aws-sdk/client-s3';
import { env, type TigrisEnvConfig } from './env.js';

const PLACEHOLDER_PREFIX = 'your_';

const isRealValue = (value: string): boolean =>
  value.trim().length > 0 && !value.trim().startsWith(PLACEHOLDER_PREFIX);

/**
 * Virtual-hosted-style addressing works natively with Tigris endpoints
 * (e.g. https://fly.storage.tigris.dev or https://t3.storage.dev).
 * Force path-style addressing only for IP/localhost/custom non-standard endpoints
 * or when explicitly requested.
 */
export const shouldForcePathStyle = (endpoint: string): boolean => {
  if (process.env.TIGRIS_FORCE_PATH_STYLE === 'true') {
    return true;
  }
  try {
    const { hostname } = new URL(endpoint);
    return (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) ||
      hostname.includes('minio')
    );
  } catch {
    return false;
  }
};

export const isTigrisConfigured = (config: TigrisEnvConfig = env.tigris): boolean =>
  isRealValue(config.accessKeyId) &&
  isRealValue(config.secretAccessKey) &&
  isRealValue(config.bucketName) &&
  isRealValue(config.endpoint);

export const createTigrisClient = (config: TigrisEnvConfig = env.tigris): S3Client => {
  return new S3Client({
    region: config.region,
    endpoint: config.endpoint,
    forcePathStyle: shouldForcePathStyle(config.endpoint),
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
};

export const tigrisClient: S3Client = createTigrisClient();
