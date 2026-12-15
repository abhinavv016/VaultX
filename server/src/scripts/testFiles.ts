import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { Readable } from 'node:stream';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { SharePermission } from '@prisma/client';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase, prisma } from '../config/database.js';
import { env } from '../config/env.js';
import { shouldForcePathStyle } from '../config/tigris.js';
import { shareFileWithUser } from '../services/storageDatabase.service.js';
import { TigrisStorageService } from '../services/tigris.service.js';
import type { ApiResponse } from '../types/api.types.js';
import type { ClerkUserProfile, SerializedUserProfile } from '../types/auth.types.js';
import type {
  DownloadUrlResponse,
  PaginatedFilesResponse,
  SerializedFileMetadata,
  UploadUrlResponse,
} from '../types/file.types.js';

interface StoredObject {
  body: Buffer;
  contentType: string;
  eTag: string;
  lastModified: Date;
  metadata: Record<string, string>;
}

const toBase64Url = (input: Buffer | string): string =>
  Buffer.from(input).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');

const signRs256Jwt = (payload: Record<string, unknown>, privateKeyPem: string): string => {
  const header = toBase64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT', cat: 'cl_B7d4PD111AAA' }));
  const body = toBase64Url(JSON.stringify(payload));
  const signingInput = `${header}.${body}`;
  const signature = crypto.sign('RSA-SHA256', Buffer.from(signingInput), privateKeyPem);
  return `${signingInput}.${toBase64Url(signature)}`;
};

const createInMemoryTigrisClient = () => {
  const objects = new Map<string, StoredObject>();
  let failDeletes = false;

  const client = new S3Client({
    region: 'auto',
    endpoint: 'https://fly.storage.tigris.dev',
    credentials: {
      accessKeyId: 'test_tigris_access_key',
      secretAccessKey: 'test_tigris_secret_key',
    },
  });

  const originalSend = client.send.bind(client);

  client.send = (async (command: unknown) => {
    if (command instanceof PutObjectCommand) {
      const { Key, Body, ContentType, Metadata } = command.input;
      if (!Key) throw new Error('Missing Key');
      const buffer = Buffer.isBuffer(Body)
        ? Body
        : typeof Body === 'string'
          ? Buffer.from(Body)
          : Body instanceof Uint8Array
            ? Buffer.from(Body)
            : Buffer.alloc(0);

      const eTag = `"${crypto.createHash('md5').update(buffer).digest('hex')}"`;
      objects.set(Key, {
        body: buffer,
        contentType: ContentType ?? 'application/octet-stream',
        eTag,
        lastModified: new Date(),
        metadata: Metadata ?? {},
      });
      return { ETag: eTag };
    }

    if (command instanceof HeadObjectCommand) {
      const { Key } = command.input;
      const obj = Key ? objects.get(Key) : undefined;
      if (!obj) {
        const notFound = new Error('NotFound') as Error & {
          name: string;
          $metadata: { httpStatusCode: number };
        };
        notFound.name = 'NotFound';
        notFound.$metadata = { httpStatusCode: 404 };
        throw notFound;
      }
      return {
        ContentLength: obj.body.length,
        ContentType: obj.contentType,
        ETag: obj.eTag,
        LastModified: obj.lastModified,
        Metadata: obj.metadata,
      };
    }

    if (command instanceof GetObjectCommand) {
      const { Key } = command.input;
      const obj = Key ? objects.get(Key) : undefined;
      if (!obj) {
        const notFound = new Error('NoSuchKey') as Error & {
          name: string;
          $metadata: { httpStatusCode: number };
        };
        notFound.name = 'NoSuchKey';
        notFound.$metadata = { httpStatusCode: 404 };
        throw notFound;
      }
      return {
        Body: Readable.from(obj.body),
        ContentLength: obj.body.length,
        ContentType: obj.contentType,
        ETag: obj.eTag,
      };
    }

    if (command instanceof DeleteObjectCommand) {
      if (failDeletes) {
        throw new Error('Simulated Tigris delete outage');
      }
      const { Key } = command.input;
      if (Key) {
        objects.delete(Key);
      }
      return {};
    }

    return originalSend(command as Parameters<typeof originalSend>[0]);
  }) as typeof client.send;

  return {
    client,
    objects,
    setFailDeletes: (value: boolean) => {
      failDeletes = value;
    },
  };
};

const runFileTests = async (): Promise<void> => {
  const runId = Date.now();
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

  const userAProfile: ClerkUserProfile = {
    clerkId: `user_file_a_${runId}`,
    email: `file.owner.${runId}@vaultx.test`,
    name: 'File Owner',
    profileImage: null,
  };
  const userBProfile: ClerkUserProfile = {
    clerkId: `user_file_b_${runId}`,
    email: `file.viewer.${runId}@vaultx.test`,
    name: 'File Viewer',
    profileImage: null,
  };

  const directory = new Map<string, ClerkUserProfile>([
    [userAProfile.clerkId, userAProfile],
    [userBProfile.clerkId, userBProfile],
  ]);

  const profileFetcher = async (clerkId: string): Promise<ClerkUserProfile> => {
    const found = directory.get(clerkId);
    if (!found) throw new Error(`Missing test user ${clerkId}`);
    return found;
  };

  const mockStore = createInMemoryTigrisClient();
  const storageService = new TigrisStorageService({
    client: mockStore.client,
    bucketName: 'vaultx-test-tigris-bucket',
    skipConfigCheck: true,
  });

  const app = createApp({
    clerkOptions: {
      publishableKey: env.clerkPublishableKey || 'pk_test_placeholder',
      secretKey: env.clerkSecretKey || 'sk_test_00000000000000000000000000000000',
      jwtKey: publicKey,
    },
    profileFetcher,
    storage: storageService,
  });

  await connectDatabase();
  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}/api`;
  const createdClerkIds = [userAProfile.clerkId, userBProfile.clerkId];

  try {
    console.log('1. Testing Tigris config & reusable storage service operations...');
    assert.equal(shouldForcePathStyle('https://fly.storage.tigris.dev'), false);
    assert.equal(shouldForcePathStyle('http://localhost:9000'), true);

    await storageService.uploadObject({
      key: 'unit-test/hello.txt',
      body: 'hello tigris',
      contentType: 'text/plain',
    });
    assert.equal(await storageService.objectExists('unit-test/hello.txt'), true);
    assert.equal(await storageService.objectExists('unit-test/missing.txt'), false);

    const unitHead = await storageService.getObjectMetadata('unit-test/hello.txt');
    assert.equal(unitHead.contentLength, 12);
    assert.equal(unitHead.contentType, 'text/plain');

    const unitObj = await storageService.getObject('unit-test/hello.txt');
    assert.equal(unitObj.contentLength, 12);

    const signedPut = await storageService.generatePresignedUploadUrl({
      key: 'unit-test/signed.txt',
      contentType: 'text/plain',
      contentLength: 10,
    });
    assert.match(
      signedPut.url,
      /^https:\/\/vaultx-test-tigris-bucket\.fly\.storage\.tigris\.dev\//,
    );
    assert.match(signedPut.url, /X-Amz-Signature=/);

    await storageService.deleteObject('unit-test/hello.txt');
    assert.equal(await storageService.objectExists('unit-test/hello.txt'), false);
    console.log('   ✔ Tigris service CRUD, metadata, existence, and SigV4 presigning verified');

    const nowSec = Math.floor(Date.now() / 1000);
    const tokenA = signRs256Jwt(
      { sub: userAProfile.clerkId, iat: nowSec - 10, nbf: nowSec - 10, exp: nowSec + 300 },
      privateKey,
    );
    const tokenB = signRs256Jwt(
      { sub: userBProfile.clerkId, iat: nowSec - 10, nbf: nowSec - 10, exp: nowSec + 300 },
      privateKey,
    );

    const meARes = await fetch(`${baseUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    const userA = ((await meARes.json()) as ApiResponse<SerializedUserProfile>).data;

    const meBRes = await fetch(`${baseUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    const userB = ((await meBRes.json()) as ApiResponse<SerializedUserProfile>).data;

    console.log('2. Testing authentication & validation on /api/files/upload-url...');
    const unauthUploadUrl = await fetch(`${baseUrl}/files/upload-url`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ originalName: 'a.txt', size: 10, mimeType: 'text/plain' }),
    });
    assert.equal(unauthUploadUrl.status, 401);

    const traversalRes = await fetch(`${baseUrl}/files/upload-url`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ originalName: '../secret.txt', size: 10, mimeType: 'text/plain' }),
    });
    assert.equal(traversalRes.status, 400);

    const badMimeRes = await fetch(`${baseUrl}/files/upload-url`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ originalName: 'file.txt', size: 10, mimeType: 'invalid' }),
    });
    assert.equal(badMimeRes.status, 400);

    const uploadUrlRes = await fetch(`${baseUrl}/files/upload-url`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        originalName: 'report.pdf',
        size: 17,
        mimeType: 'application/pdf',
      }),
    });
    assert.equal(uploadUrlRes.status, 200);
    const uploadUrlBody = (await uploadUrlRes.json()) as ApiResponse<UploadUrlResponse>;
    assert.ok(uploadUrlBody.data.objectKey.startsWith(`users/${userA.id}/`));
    assert.equal(uploadUrlBody.data.expiresInSeconds, 300);
    assert.match(uploadUrlBody.data.uploadUrl, /X-Amz-Algorithm=AWS4-HMAC-SHA256/);
    console.log('   ✔ Upload URL authentication, validation, and key scoping verified');

    console.log('3. Testing direct upload verification & incomplete upload cleanup...');
    const missingObjRes = await fetch(`${baseUrl}/files/complete-upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        objectKey: uploadUrlBody.data.objectKey,
        originalName: 'report.pdf',
      }),
    });
    assert.equal(missingObjRes.status, 404);

    // User B cannot register User A's objectKey.
    const crossKeyRes = await fetch(`${baseUrl}/files/complete-upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenB}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        objectKey: uploadUrlBody.data.objectKey,
        originalName: 'report.pdf',
      }),
    });
    assert.equal(crossKeyRes.status, 403);

    // Client cannot supply spoofed size/mimeType fields to complete-upload.
    const spoofCompleteRes = await fetch(`${baseUrl}/files/complete-upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        objectKey: uploadUrlBody.data.objectKey,
        originalName: 'report.pdf',
        size: 1,
      }),
    });
    assert.equal(spoofCompleteRes.status, 400);

    // Simulate direct client upload into Tigris (17 bytes PDF).
    const payloadBytes = Buffer.from('%PDF-1.4-vaultx!!');
    await storageService.uploadObject({
      key: uploadUrlBody.data.objectKey,
      body: payloadBytes,
      contentType: 'application/pdf',
    });

    const checksum = crypto.createHash('sha256').update(payloadBytes).digest('hex');

    const completeRes = await fetch(`${baseUrl}/files/complete-upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        objectKey: uploadUrlBody.data.objectKey,
        originalName: 'report.pdf',
        checksum,
      }),
    });
    assert.equal(completeRes.status, 201);
    const completeBody = (await completeRes.json()) as ApiResponse<SerializedFileMetadata>;
    assert.equal(completeBody.data.size, String(payloadBytes.length));
    assert.equal(completeBody.data.mimeType, 'application/pdf');
    assert.equal(completeBody.data.storageProvider, 'tigris');
    assert.equal(completeBody.data.checksum, checksum);

    const dbUserAfterUpload = await prisma.user.findUniqueOrThrow({ where: { id: userA.id } });
    assert.equal(dbUserAfterUpload.storageUsed, BigInt(payloadBytes.length));

    // Verify rejected upload cleans up orphaned Tigris object (e.g., duplicate filename).
    const orphanKey = `users/${userA.id}/orphan-duplicate.pdf`;
    await storageService.uploadObject({
      key: orphanKey,
      body: Buffer.from('orphan-data'),
      contentType: 'application/pdf',
    });
    const conflictRes = await fetch(`${baseUrl}/files/complete-upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        objectKey: orphanKey,
        originalName: 'report.pdf',
      }),
    });
    assert.equal(conflictRes.status, 409);
    assert.equal(await storageService.objectExists(orphanKey), false);
    console.log('   ✔ HeadObject verification, quota update, and orphan cleanup verified');

    console.log('4. Testing metadata, download URL, sharing permissions, and deletion...');
    const fileId = completeBody.data.id;

    const unsharedMeta = await fetch(`${baseUrl}/files/${fileId}/metadata`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(unsharedMeta.status, 403);

    const ownerMeta = await fetch(`${baseUrl}/files/${fileId}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(ownerMeta.status, 200);
    const ownerMetaBody = (await ownerMeta.json()) as ApiResponse<SerializedFileMetadata>;
    assert.equal(ownerMetaBody.data.id, fileId);
    assert.equal(ownerMetaBody.data.storageProvider, 'tigris');
    assert.equal(ownerMetaBody.data.checksum, checksum);

    // Upload a second file to verify paginated listing, sorting, and per-user isolation.
    const secondUrlRes = await fetch(`${baseUrl}/files/upload-url`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        originalName: 'avatar.png',
        size: 10,
        mimeType: 'image/png',
      }),
    });
    assert.equal(secondUrlRes.status, 200);
    const secondUrlBody = (await secondUrlRes.json()) as ApiResponse<UploadUrlResponse>;
    await storageService.uploadObject({
      key: secondUrlBody.data.objectKey,
      body: Buffer.from('0123456789'),
      contentType: 'image/png',
    });
    const secondCompleteRes = await fetch(`${baseUrl}/files/complete-upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        objectKey: secondUrlBody.data.objectKey,
        originalName: 'avatar.png',
      }),
    });
    assert.equal(secondCompleteRes.status, 201);
    const secondFileId = ((await secondCompleteRes.json()) as ApiResponse<SerializedFileMetadata>)
      .data.id;

    // Paginated listing (limit=1, page=1 and page=2).
    const page1Res = await fetch(`${baseUrl}/files?page=1&limit=1&sortBy=name&sortOrder=asc`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(page1Res.status, 200);
    const page1Body = (await page1Res.json()) as ApiResponse<PaginatedFilesResponse>;
    assert.equal(page1Body.data.files.length, 1);
    assert.equal(page1Body.data.files[0]?.name, 'avatar.png');
    assert.equal(page1Body.data.pagination.totalItems, 2);
    assert.equal(page1Body.data.pagination.totalPages, 2);
    assert.equal(page1Body.data.pagination.hasNextPage, true);

    const page2Res = await fetch(`${baseUrl}/files?page=2&limit=1&sortBy=name&sortOrder=asc`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(page2Res.status, 200);
    const page2Body = (await page2Res.json()) as ApiResponse<PaginatedFilesResponse>;
    assert.equal(page2Body.data.files[0]?.name, 'report.pdf');
    assert.equal(page2Body.data.pagination.hasNextPage, false);

    // User B sees 0 owned files.
    const userBListRes = await fetch(`${baseUrl}/files`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(userBListRes.status, 200);
    const userBListBody = (await userBListRes.json()) as ApiResponse<PaginatedFilesResponse>;
    assert.equal(userBListBody.data.files.length, 0);

    // Rename file (User B forbidden; User A conflict rejected; User A valid rename succeeds).
    const crossRenameRes = await fetch(`${baseUrl}/files/${fileId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenB}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'hacked.pdf' }),
    });
    assert.equal(crossRenameRes.status, 403);

    const conflictRenameRes = await fetch(`${baseUrl}/files/${fileId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'avatar.png' }),
    });
    assert.equal(conflictRenameRes.status, 409);

    const renameRes = await fetch(`${baseUrl}/files/${fileId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'q4-report.pdf' }),
    });
    assert.equal(renameRes.status, 200);
    const renameBody = (await renameRes.json()) as ApiResponse<SerializedFileMetadata>;
    assert.equal(renameBody.data.name, 'q4-report.pdf');
    assert.equal(renameBody.data.originalName, 'report.pdf');

    // Delete second file so User A storageUsed returns to payloadBytes.length before delete rollback test.
    const deleteSecondRes = await fetch(`${baseUrl}/files/${secondFileId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(deleteSecondRes.status, 200);

    await shareFileWithUser(fileId, userA.id, userB.id, SharePermission.VIEWER);

    const viewerDownload = await fetch(`${baseUrl}/files/${fileId}/download-url`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(viewerDownload.status, 200);
    const downloadBody = (await viewerDownload.json()) as ApiResponse<DownloadUrlResponse>;
    assert.equal(downloadBody.data.fileId, fileId);
    assert.equal(downloadBody.data.expiresInSeconds, 120);
    assert.match(downloadBody.data.downloadUrl, /X-Amz-Signature=/);

    // Viewer cannot delete owned file.
    const viewerDelete = await fetch(`${baseUrl}/files/${fileId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(viewerDelete.status, 403);

    // Simulate Tigris failure during delete -> DB transaction must roll back cleanly.
    mockStore.setFailDeletes(true);
    const failedDelete = await fetch(`${baseUrl}/files/${fileId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(failedDelete.status, 500);
    const userStillCharged = await prisma.user.findUniqueOrThrow({ where: { id: userA.id } });
    assert.equal(userStillCharged.storageUsed, BigInt(payloadBytes.length));
    mockStore.setFailDeletes(false);

    // Owner delete succeeds and removes both Tigris object and PostgreSQL metadata.
    const ownerDelete = await fetch(`${baseUrl}/files/${fileId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(ownerDelete.status, 200);
    assert.equal(await storageService.objectExists(uploadUrlBody.data.objectKey), false);

    const userAfterDelete = await prisma.user.findUniqueOrThrow({ where: { id: userA.id } });
    assert.equal(userAfterDelete.storageUsed, 0n);

    const metaAfterDelete = await fetch(`${baseUrl}/files/${fileId}/metadata`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(metaAfterDelete.status, 404);
    console.log('   ✔ Metadata, presigned download, rollback consistency, and deletion verified');

    console.log('\nAll Tigris Object Storage API tests passed!');
  } finally {
    await prisma.user.deleteMany({
      where: { clerkId: { in: createdClerkIds } },
    });
    server.closeAllConnections();
    server.close();
    await disconnectDatabase();
  }
};

runFileTests().catch((error) => {
  console.error('Tigris file API test failed:', error);
  process.exit(1);
});
