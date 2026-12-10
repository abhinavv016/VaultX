import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { SharePermission } from '@prisma/client';
import { Router } from 'express';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase, prisma } from '../config/database.js';
import { env } from '../config/env.js';
import { createRequireAuthMiddleware } from '../middlewares/auth.middleware.js';
import { requireResourceAccess } from '../middlewares/authorize.middleware.js';
import {
  createFileWithQuotaCheck,
  createFolder,
  shareFolderWithUser,
} from '../services/storageDatabase.service.js';
import type { ApiResponse } from '../types/api.types.js';
import type { ClerkUserProfile, SerializedUserProfile } from '../types/auth.types.js';

const toBase64Url = (input: Buffer | string): string =>
  Buffer.from(input).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');

const signRs256Jwt = (payload: Record<string, unknown>, privateKeyPem: string): string => {
  const header = toBase64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT', cat: 'cl_B7d4PD111AAA' }));
  const body = toBase64Url(JSON.stringify(payload));
  const signingInput = `${header}.${body}`;
  const signature = crypto.sign('RSA-SHA256', Buffer.from(signingInput), privateKeyPem);
  return `${signingInput}.${toBase64Url(signature)}`;
};

const runAuthTests = async (): Promise<void> => {
  const runId = Date.now();
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  const wrongKeys = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

  const userAProfile: ClerkUserProfile = {
    clerkId: `user_test_a_${runId}`,
    email: `alice.${runId}@vaultx.test`,
    name: 'Alice VaultX',
    profileImage: 'https://example.com/alice.png',
  };

  const userBProfile: ClerkUserProfile = {
    clerkId: `user_test_b_${runId}`,
    email: `bob.${runId}@vaultx.test`,
    name: 'Bob VaultX',
    profileImage: 'https://example.com/bob.png',
  };

  const mockClerkDirectory = new Map<string, ClerkUserProfile>([
    [userAProfile.clerkId, userAProfile],
    [userBProfile.clerkId, userBProfile],
  ]);

  const profileFetcher = async (clerkId: string): Promise<ClerkUserProfile> => {
    const profile = mockClerkDirectory.get(clerkId);
    if (!profile) {
      throw new Error(`Unknown Clerk test user: ${clerkId}`);
    }
    return profile;
  };

  const testAuthMiddleware = createRequireAuthMiddleware({
    profileFetcher,
    requireConfiguredKeys: false,
  });

  const testAuthzRouter = Router();
  testAuthzRouter.get(
    '/test-authz/folders/:id/read',
    testAuthMiddleware,
    requireResourceAccess('folder', 'VIEWER', 'id'),
    (req, res) => res.status(200).json({ success: true, userId: req.authUser?.id }),
  );
  testAuthzRouter.patch(
    '/test-authz/folders/:id/edit',
    testAuthMiddleware,
    requireResourceAccess('folder', 'EDITOR', 'id'),
    (req, res) => res.status(200).json({ success: true, userId: req.authUser?.id }),
  );
  testAuthzRouter.delete(
    '/test-authz/folders/:id/owner',
    testAuthMiddleware,
    requireResourceAccess('folder', 'OWNER', 'id'),
    (req, res) => res.status(200).json({ success: true, userId: req.authUser?.id }),
  );
  testAuthzRouter.get(
    '/test-authz/files/:id/read',
    testAuthMiddleware,
    requireResourceAccess('file', 'VIEWER', 'id'),
    (req, res) => res.status(200).json({ success: true, userId: req.authUser?.id }),
  );
  testAuthzRouter.patch(
    '/test-authz/files/:id/edit',
    testAuthMiddleware,
    requireResourceAccess('file', 'EDITOR', 'id'),
    (req, res) => res.status(200).json({ success: true, userId: req.authUser?.id }),
  );

  const app = createApp({
    clerkOptions: {
      publishableKey: env.clerkPublishableKey || 'pk_test_placeholder',
      secretKey: env.clerkSecretKey || 'sk_test_00000000000000000000000000000000',
      jwtKey: publicKey,
    },
    profileFetcher,
    extraApiRouter: testAuthzRouter,
  });

  await connectDatabase();
  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}/api`;
  const createdClerkIds = [userAProfile.clerkId, userBProfile.clerkId];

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
    const expiredToken = signRs256Jwt(
      { sub: userAProfile.clerkId, iat: nowSec - 600, nbf: nowSec - 600, exp: nowSec - 60 },
      privateKey,
    );
    const invalidSigToken = signRs256Jwt(
      { sub: userAProfile.clerkId, iat: nowSec - 10, nbf: nowSec - 10, exp: nowSec + 300 },
      wrongKeys.privateKey,
    );

    console.log('1. Testing unauthenticated, expired, and invalid signature tokens...');
    const unauthRes = await fetch(`${baseUrl}/auth/me`);
    assert.equal(unauthRes.status, 401);

    const expiredRes = await fetch(`${baseUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${expiredToken}` },
    });
    assert.equal(expiredRes.status, 401);

    const invalidSigRes = await fetch(`${baseUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${invalidSigToken}` },
    });
    assert.equal(invalidSigRes.status, 401);
    console.log('   ✔ Missing, expired, and invalid JWTs rejected with 401');

    console.log('2. Testing multi-user authentication & PostgreSQL synchronization...');
    const resA = await fetch(`${baseUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(resA.status, 200);
    const bodyA = (await resA.json()) as ApiResponse<SerializedUserProfile>;
    assert.equal(bodyA.data.clerkId, userAProfile.clerkId);
    assert.equal(bodyA.data.email, userAProfile.email);

    const resB = await fetch(`${baseUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(resB.status, 200);
    const bodyB = (await resB.json()) as ApiResponse<SerializedUserProfile>;
    assert.equal(bodyB.data.clerkId, userBProfile.clerkId);
    assert.equal(bodyB.data.email, userBProfile.email);
    assert.notEqual(bodyA.data.id, bodyB.data.id);
    console.log('   ✔ User A and User B authenticated and synced to distinct PostgreSQL rows');

    console.log('3. Testing protection against spoofed user IDs & profile sync...');
    const spoofQueryRes = await fetch(
      `${baseUrl}/auth/me?userId=${bodyA.data.id}&clerkId=${userAProfile.clerkId}`,
      { headers: { Authorization: `Bearer ${tokenB}` } },
    );
    assert.equal(spoofQueryRes.status, 200);
    const spoofQueryBody = (await spoofQueryRes.json()) as ApiResponse<SerializedUserProfile>;
    assert.equal(spoofQueryBody.data.id, bodyB.data.id);

    const spoofBodyRes = await fetch(`${baseUrl}/auth/sync`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenB}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ userId: bodyA.data.id }),
    });
    assert.equal(spoofBodyRes.status, 400);

    mockClerkDirectory.set(userAProfile.clerkId, {
      ...userAProfile,
      name: 'Alice Updated',
    });
    const syncResA = await fetch(`${baseUrl}/auth/sync`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(syncResA.status, 200);
    const syncedBodyA = (await syncResA.json()) as ApiResponse<SerializedUserProfile>;
    assert.equal(syncedBodyA.data.name, 'Alice Updated');
    console.log('   ✔ Spoofed IDs ignored/rejected and Clerk profile sync updated PostgreSQL');

    console.log('4. Testing authorization middleware across User A and User B...');
    const folderA = await createFolder({
      ownerId: bodyA.data.id,
      name: `AlicePrivate_${runId}`,
    });
    const fileA = await createFileWithQuotaCheck({
      ownerId: bodyA.data.id,
      folderId: folderA.id,
      name: 'secret.txt',
      originalName: 'secret.txt',
      mimeType: 'text/plain',
      size: 128n,
      s3Key: `tests/auth/${runId}/secret.txt`,
      s3Bucket: 'vaultx-test-bucket',
    });

    const badUuidRes = await fetch(`${baseUrl}/test-authz/folders/not-a-uuid/read`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(badUuidRes.status, 400);

    const ownerReadRes = await fetch(`${baseUrl}/test-authz/folders/${folderA.id}/read`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(ownerReadRes.status, 200);

    const crossUserFolderRead = await fetch(`${baseUrl}/test-authz/folders/${folderA.id}/read`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(crossUserFolderRead.status, 403);

    const crossUserFileRead = await fetch(`${baseUrl}/test-authz/files/${fileA.id}/read`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(crossUserFileRead.status, 403);

    await shareFolderWithUser(folderA.id, bodyA.data.id, bodyB.data.id, SharePermission.VIEWER);

    const viewerFolderRead = await fetch(`${baseUrl}/test-authz/folders/${folderA.id}/read`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(viewerFolderRead.status, 200);

    const viewerInheritedFileRead = await fetch(`${baseUrl}/test-authz/files/${fileA.id}/read`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(viewerInheritedFileRead.status, 200);

    const viewerCannotEdit = await fetch(`${baseUrl}/test-authz/folders/${folderA.id}/edit`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(viewerCannotEdit.status, 403);

    await shareFolderWithUser(folderA.id, bodyA.data.id, bodyB.data.id, SharePermission.EDITOR);

    const editorCanEditFile = await fetch(`${baseUrl}/test-authz/files/${fileA.id}/edit`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(editorCanEditFile.status, 200);

    const editorCannotOwn = await fetch(`${baseUrl}/test-authz/folders/${folderA.id}/owner`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(editorCannotOwn.status, 403);
    console.log('   ✔ Ownership, VIEWER, EDITOR, and cross-user isolation verified');

    console.log('\nAll Phase 3 multi-user authentication & authorization tests passed!');
  } finally {
    await prisma.user.deleteMany({
      where: { clerkId: { in: createdClerkIds } },
    });
    server.closeAllConnections();
    server.close();
    await disconnectDatabase();
  }
};

runAuthTests().catch((error) => {
  console.error('Auth test failed:', error);
  process.exit(1);
});
