import assert from 'node:assert/strict';
import { env } from '../config/env.js';
import { isTigrisConfigured } from '../config/tigris.js';
import { tigrisService } from '../services/tigris.service.js';

const configureAndVerifyLiveTigris = async (): Promise<void> => {
  if (!isTigrisConfigured()) {
    console.error('Tigris credentials are not configured in server/.env');
    process.exit(1);
  }

  console.log(`1. Configuring bucket CORS for ${env.clientUrl}...`);
  await tigrisService.configureCors(env.clientUrl);
  console.log(`   ✔ CORS configured on bucket "${env.tigris.bucketName}"`);

  console.log('2. Testing live presigned PUT + HeadObject + presigned GET + Delete...');
  const samples = [
    {
      key: `smoke-tests/${Date.now()}-hello.txt`,
      contentType: 'text/plain',
      payload: Buffer.from('VaultX live Tigris text upload test'),
    },
    {
      key: `smoke-tests/${Date.now()}-pixel.png`,
      contentType: 'image/png',
      payload: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    },
  ];

  for (const sample of samples) {
    try {
      const { url: putUrl } = await tigrisService.generatePresignedUploadUrl({
        key: sample.key,
        contentType: sample.contentType,
        contentLength: sample.payload.length,
        expiresInSeconds: 60,
      });

      const putRes = await fetch(putUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': sample.contentType,
          'Content-Length': String(sample.payload.length),
        },
        body: sample.payload,
      });
      assert.equal(putRes.status, 200, `Presigned PUT failed for ${sample.contentType}`);

      const head = await tigrisService.getObjectMetadata(sample.key);
      assert.equal(head.contentLength, sample.payload.length);
      assert.equal(head.contentType, sample.contentType);

      const { url: getUrl } = await tigrisService.generatePresignedDownloadUrl({
        key: sample.key,
        fileName: sample.key.split('/').pop() ?? 'file',
        contentType: sample.contentType,
        expiresInSeconds: 60,
      });

      const getRes = await fetch(getUrl);
      assert.equal(getRes.status, 200, `Presigned GET failed for ${sample.contentType}`);
      const downloaded = Buffer.from(await getRes.arrayBuffer());
      assert.deepEqual(downloaded, sample.payload);
    } finally {
      await tigrisService.deleteObject(sample.key);
    }
  }

  console.log('   ✔ Live presigned PUT, HeadObject, presigned GET, and Delete verified');
};

configureAndVerifyLiveTigris().catch((error) => {
  console.error('Live Tigris verification failed:', error);
  process.exit(1);
});
