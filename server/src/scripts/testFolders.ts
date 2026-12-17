import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import {
  DeleteObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase, prisma } from '../config/database.js';
import { env } from '../config/env.js';
import { TigrisStorageService } from '../services/tigris.service.js';
import type { ApiResponse } from '../types/api.types.js';
import type { ClerkUserProfile, SerializedUserProfile } from '../types/auth.types.js';
import type {
  PaginatedFilesResponse,
  SerializedFileMetadata,
  UploadUrlResponse,
  UserStorageSummary,
} from '../types/file.types.js';
import type { FolderDetailsResponse, SerializedFolder } from '../types/folder.types.js';

const toBase64Url = (input: Buffer | string): string =>
  Buffer.from(input).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');

const signRs256Jwt = (payload: Record<string, unknown>, privateKeyPem: string): string => {
  const header = toBase64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT', cat: 'cl_B7d4PD111AAA' }));
  const body = toBase64Url(JSON.stringify(payload));
  const signingInput = `${header}.${body}`;
  const signature = crypto.sign('RSA-SHA256', Buffer.from(signingInput), privateKeyPem);
  return `${signingInput}.${toBase64Url(signature)}`;
};

const createMockS3Client = () => {
  const objects = new Map<string, { body: Buffer; contentType: string }>();
  const client = new S3Client({
    region: 'auto',
    endpoint: 'https://fly.storage.tigris.dev',
    credentials: { accessKeyId: 'test_key', secretAccessKey: 'test_secret' },
  });

  client.send = (async (command: unknown) => {
    if (command instanceof PutObjectCommand) {
      const { Key, Body, ContentType } = command.input;
      if (!Key) throw new Error('Missing key');
      const buf = Buffer.isBuffer(Body)
        ? Body
        : typeof Body === 'string'
          ? Buffer.from(Body)
          : Buffer.from(Body as Uint8Array);
      objects.set(Key, { body: buf, contentType: ContentType ?? 'application/octet-stream' });
      return { ETag: '"mock-etag"' };
    }
    if (command instanceof HeadObjectCommand) {
      const obj = command.input.Key ? objects.get(command.input.Key) : undefined;
      if (!obj) {
        const err = new Error('NotFound') as Error & { name: string };
        err.name = 'NotFound';
        throw err;
      }
      return { ContentLength: obj.body.length, ContentType: obj.contentType, ETag: '"mock-etag"' };
    }
    if (command instanceof DeleteObjectCommand) {
      if (command.input.Key) objects.delete(command.input.Key);
      return {};
    }
    return {};
  }) as typeof client.send;

  return { client, objects };
};

const runFolderAndOrganizationTests = async (): Promise<void> => {
  const runId = Date.now();
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

  const userAProfile: ClerkUserProfile = {
    clerkId: `user_org_a_${runId}`,
    email: `org.owner.${runId}@vaultx.test`,
    name: 'Org Owner',
    profileImage: null,
  };
  const userBProfile: ClerkUserProfile = {
    clerkId: `user_org_b_${runId}`,
    email: `org.other.${runId}@vaultx.test`,
    name: 'Org Other',
    profileImage: null,
  };

  const directory = new Map<string, ClerkUserProfile>([
    [userAProfile.clerkId, userAProfile],
    [userBProfile.clerkId, userBProfile],
  ]);

  const mockStore = createMockS3Client();
  const storageService = new TigrisStorageService({
    client: mockStore.client,
    bucketName: 'vaultx-test-org-bucket',
    skipConfigCheck: true,
  });

  const app = createApp({
    clerkOptions: {
      publishableKey: env.clerkPublishableKey || 'pk_test_placeholder',
      secretKey: env.clerkSecretKey || 'sk_test_00000000000000000000000000000000',
      jwtKey: publicKey,
    },
    profileFetcher: async (clerkId) => {
      const profile = directory.get(clerkId);
      if (!profile) throw new Error(`Missing test user ${clerkId}`);
      return profile;
    },
    storage: storageService,
  });

  await connectDatabase();
  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}/api`;
  const createdClerkIds = [userAProfile.clerkId, userBProfile.clerkId];

  const uploadViaApi = async (
    token: string,
    name: string,
    mimeType: string,
    bytes: Buffer,
    folderId: string | null = null,
  ): Promise<SerializedFileMetadata> => {
    const urlRes = await fetch(`${baseUrl}/files/upload-url`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ originalName: name, size: bytes.length, mimeType, folderId }),
    });
    assert.equal(urlRes.status, 200);
    const { data: presigned } = (await urlRes.json()) as ApiResponse<UploadUrlResponse>;

    await storageService.uploadObject({
      key: presigned.objectKey,
      body: bytes,
      contentType: mimeType,
    });

    const completeRes = await fetch(`${baseUrl}/files/complete-upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        objectKey: presigned.objectKey,
        originalName: name,
        folderId,
      }),
    });
    assert.equal(completeRes.status, 201);
    return ((await completeRes.json()) as ApiResponse<SerializedFileMetadata>).data;
  };

  try {
    const nowSec = Math.floor(Date.now() / 1000);
    const tokenA = signRs256Jwt(
      { sub: userAProfile.clerkId, iat: nowSec - 10, nbf: nowSec - 10, exp: nowSec + 300 },
      privateKey,
    );
    const tokenB = signRs256Jwt(
      { sub: userBProfile.clerkId, iat: nowSec - 10, nbf: nowSec - 10, exp: nowSec + 300 },
      privateKey,
    );

    const meA = await fetch(`${baseUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    const userA = ((await meA.json()) as ApiResponse<SerializedUserProfile>).data;
    await fetch(`${baseUrl}/auth/me`, { headers: { Authorization: `Bearer ${tokenB}` } });

    console.log('1. Testing folder creation, breadcrumbs, rename, and cycle prevention...');
    const rootRes = await fetch(`${baseUrl}/folders`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Projects' }),
    });
    assert.equal(rootRes.status, 201);
    const projectsFolder = ((await rootRes.json()) as ApiResponse<SerializedFolder>).data;

    const childRes = await fetch(`${baseUrl}/folders`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: '2026', parentFolderId: projectsFolder.id }),
    });
    assert.equal(childRes.status, 201);
    const childFolder = ((await childRes.json()) as ApiResponse<SerializedFolder>).data;

    // Breadcrumbs check
    const detailsRes = await fetch(`${baseUrl}/folders/${childFolder.id}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(detailsRes.status, 200);
    const detailsBody = (await detailsRes.json()) as ApiResponse<FolderDetailsResponse>;
    assert.deepEqual(
      detailsBody.data.breadcrumbs.map((b) => b.name),
      ['Projects', '2026'],
    );

    // Cross-user isolation
    const crossFolderRes = await fetch(`${baseUrl}/folders/${projectsFolder.id}`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(crossFolderRes.status, 403);

    // Circular move blocked
    const cycleRes = await fetch(`${baseUrl}/folders/${projectsFolder.id}/move`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ parentFolderId: childFolder.id }),
    });
    assert.equal(cycleRes.status, 400);

    // Rename folder
    const renameFolderRes = await fetch(`${baseUrl}/folders/${childFolder.id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Q4-2026' }),
    });
    assert.equal(renameFolderRes.status, 200);
    assert.equal(
      ((await renameFolderRes.json()) as ApiResponse<SerializedFolder>).data.name,
      'Q4-2026',
    );
    console.log('   ✔ Folder CRUD, breadcrumbs, rename, isolation, and cycle guard verified');

    console.log('2. Testing category filters, storage summary, and file move between folders...');
    const imgFile = await uploadViaApi(tokenA, 'photo.png', 'image/png', Buffer.from('img-bytes'));
    await uploadViaApi(tokenA, 'clip.mp4', 'video/mp4', Buffer.from('video-bytes'));
    await uploadViaApi(tokenA, 'spec.pdf', 'application/pdf', Buffer.from('pdf-bytes'));
    await uploadViaApi(tokenA, 'song.mp3', 'audio/mpeg', Buffer.from('audio-bytes'));
    await uploadViaApi(tokenA, 'archive.zip', 'application/zip', Buffer.from('zip-bytes'));

    for (const [category, expectedName] of [
      ['images', 'photo.png'],
      ['videos', 'clip.mp4'],
      ['documents', 'spec.pdf'],
      ['audio', 'song.mp3'],
      ['other', 'archive.zip'],
    ] as const) {
      const catRes = await fetch(`${baseUrl}/files?category=${category}`, {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      assert.equal(catRes.status, 200);
      const catBody = (await catRes.json()) as ApiResponse<PaginatedFilesResponse>;
      assert.equal(catBody.data.files.length, 1);
      assert.equal(catBody.data.files[0]?.name, expectedName);
    }

    const summaryRes = await fetch(`${baseUrl}/files/summary`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(summaryRes.status, 200);
    const summaryBody = (await summaryRes.json()) as ApiResponse<UserStorageSummary>;
    assert.equal(summaryBody.data.totalFiles, 5);
    assert.equal(summaryBody.data.totalFolders, 2);
    assert.equal(summaryBody.data.categories.images.count, 1);
    assert.equal(summaryBody.data.categories.documents.count, 1);

    // Move imgFile into Q4-2026 folder
    const moveFileRes = await fetch(`${baseUrl}/files/${imgFile.id}/move`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ folderId: childFolder.id }),
    });
    assert.equal(moveFileRes.status, 200);
    assert.equal(
      ((await moveFileRes.json()) as ApiResponse<SerializedFileMetadata>).data.folderId,
      childFolder.id,
    );

    // User B cannot move User A's file
    const crossMoveRes = await fetch(`${baseUrl}/files/${imgFile.id}/move`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenB}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ folderId: null }),
    });
    assert.equal(crossMoveRes.status, 403);
    console.log('   ✔ Category filters, summary, and file moving verified');

    console.log('3. Testing cascading folder delete removes Tigris objects & updates storage...');
    const delFolderRes = await fetch(`${baseUrl}/folders/${projectsFolder.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(delFolderRes.status, 200);
    const delData = (
      (await delFolderRes.json()) as ApiResponse<{
        deletedFolderId: string;
        deletedFileCount: number;
        reclaimedBytes: string;
      }>
    ).data;
    assert.equal(delData.deletedFileCount, 1);
    assert.equal(delData.reclaimedBytes, String('img-bytes'.length));
    assert.equal(await storageService.objectExists(imgFile.objectKey), false);

    const userAfterFolderDelete = await prisma.user.findUniqueOrThrow({ where: { id: userA.id } });
    const expectedRemainingBytes =
      'video-bytes'.length + 'pdf-bytes'.length + 'audio-bytes'.length + 'zip-bytes'.length;
    assert.equal(userAfterFolderDelete.storageUsed, BigInt(expectedRemainingBytes));
    console.log('   ✔ Cascading folder delete cleaned Tigris objects and storageUsed');

    console.log('\nAll Phase 5 folder & file organization tests passed!');
  } finally {
    await prisma.user.deleteMany({
      where: { clerkId: { in: createdClerkIds } },
    });
    server.closeAllConnections();
    server.close();
    await disconnectDatabase();
  }
};

runFolderAndOrganizationTests().catch((error) => {
  console.error('Folder & organization test failed:', error);
  process.exit(1);
});
