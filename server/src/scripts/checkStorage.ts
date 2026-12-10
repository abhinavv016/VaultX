import { env } from '../config/env.js';
import { isTigrisConfigured } from '../config/tigris.js';
import { tigrisService } from '../services/tigris.service.js';

const checkStorageConnection = async (): Promise<void> => {
  console.log('Checking Tigris Object Storage configuration...');

  if (!isTigrisConfigured()) {
    console.error(
      '✖ Tigris storage is NOT configured: replace the placeholder TIGRIS_* values in server/.env.',
    );
    process.exit(1);
  }

  console.log(`Endpoint: ${env.tigris.endpoint}`);
  console.log(`Bucket:   ${env.tigris.bucketName}`);

  const result = await tigrisService.checkConnection();
  console.log(`✔ Connected to Tigris bucket "${result.bucket}" at ${result.endpoint}`);
};

checkStorageConnection().catch((error) => {
  console.error('✖ Failed to connect to Tigris storage:', error);
  process.exit(1);
});
