import assert from 'node:assert/strict';
import { Prisma, SharePermission } from '@prisma/client';
import { connectDatabase, disconnectDatabase, prisma } from '../config/database.js';
import {
  createFileWithQuotaCheck,
  createFolder,
  deleteFileWithStorageUpdate,
  deleteFolderSubtreeWithStorageUpdate,
  getFolderContents,
  moveFolder,
  shareFileWithUser,
  shareFolderWithUser,
  upsertUser,
} from '../services/storageDatabase.service.js';
import { AppError } from '../utils/AppError.js';

const runDatabaseTests = async (): Promise<void> => {
  const runId = Date.now();
  const ownerClerkId = `test_clerk_owner_${runId}`;
  const collaboratorClerkId = `test_clerk_collab_${runId}`;
  const createdUserIds: string[] = [];

  try {
    console.log('1. Testing PostgreSQL connection...');
    await connectDatabase();
    console.log('   ✔ Connected to PostgreSQL');

    console.log('2. Testing User creation & storage quota defaults...');
    const owner = await upsertUser({
      clerkId: ownerClerkId,
      email: `owner.${runId}@vaultx.test`,
      name: 'Test Owner',
      storageLimit: 1000n,
    });
    createdUserIds.push(owner.id);

    const collaborator = await upsertUser({
      clerkId: collaboratorClerkId,
      email: `collab.${runId}@vaultx.test`,
      name: 'Test Collaborator',
    });
    createdUserIds.push(collaborator.id);
    assert.equal(owner.storageUsed, 0n);
    assert.equal(owner.storageLimit, 1000n);
    console.log('   ✔ Users created with accurate defaults');

    console.log('3. Testing nested Folder hierarchy & root uniqueness...');
    const rootFolder = await createFolder({
      ownerId: owner.id,
      name: 'Engineering',
    });
    const subFolder = await createFolder({
      ownerId: owner.id,
      name: 'Specs',
      parentFolderId: rootFolder.id,
    });
    const deepFolder = await createFolder({
      ownerId: owner.id,
      name: '2026',
      parentFolderId: subFolder.id,
    });

    await assert.rejects(
      () => createFolder({ ownerId: owner.id, name: 'Engineering' }),
      (err: unknown) => err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002',
    );
    console.log('   ✔ Nested folders created and duplicate root folder rejected');

    console.log('4. Testing circular folder relationship prevention (service + DB trigger)...');
    await assert.rejects(
      () => moveFolder(rootFolder.id, owner.id, deepFolder.id),
      (err: unknown) => err instanceof AppError && err.code === 'CIRCULAR_FOLDER_HIERARCHY',
    );

    // Also verify database-level trigger rejects cycles even if bypassing service logic.
    await assert.rejects(
      () =>
        prisma.folder.update({
          where: { id: rootFolder.id },
          data: { parentFolderId: deepFolder.id },
        }),
      (err: unknown) => err instanceof Error && /circular/i.test(err.message),
    );
    console.log('   ✔ Circular folder relationships blocked at both service and DB levels');

    console.log('5. Testing transactional File creation & storageUsed tracking...');
    const rootFile = await createFileWithQuotaCheck({
      ownerId: owner.id,
      name: 'readme.txt',
      originalName: 'readme.txt',
      mimeType: 'text/plain',
      size: 250n,
      s3Key: `tests/${runId}/readme.txt`,
      s3Bucket: 'vaultx-test-bucket',
    });

    const nestedFile = await createFileWithQuotaCheck({
      ownerId: owner.id,
      folderId: deepFolder.id,
      name: 'architecture.pdf',
      originalName: 'architecture.pdf',
      mimeType: 'application/pdf',
      size: 500n,
      s3Key: `tests/${runId}/architecture.pdf`,
      s3Bucket: 'vaultx-test-bucket',
    });

    const ownerAfterUploads = await prisma.user.findUniqueOrThrow({ where: { id: owner.id } });
    assert.equal(ownerAfterUploads.storageUsed, 750n);

    // Verify quota overflow is rejected atomically.
    await assert.rejects(
      () =>
        createFileWithQuotaCheck({
          ownerId: owner.id,
          name: 'too-large.bin',
          originalName: 'too-large.bin',
          mimeType: 'application/octet-stream',
          size: 300n,
          s3Key: `tests/${runId}/too-large.bin`,
          s3Bucket: 'vaultx-test-bucket',
        }),
      (err: unknown) => err instanceof AppError && err.code === 'STORAGE_QUOTA_EXCEEDED',
    );
    console.log('   ✔ File uploads incremented storageUsed and enforced quota');

    console.log('6. Testing FileShare & FolderShare constraints...');
    const fileShare = await shareFileWithUser(
      rootFile.id,
      owner.id,
      collaborator.id,
      SharePermission.VIEWER,
    );
    const updatedFileShare = await shareFileWithUser(
      rootFile.id,
      owner.id,
      collaborator.id,
      SharePermission.EDITOR,
    );
    assert.equal(fileShare.id, updatedFileShare.id);
    assert.equal(updatedFileShare.permission, SharePermission.EDITOR);

    const folderShare = await shareFolderWithUser(
      rootFolder.id,
      owner.id,
      collaborator.id,
      SharePermission.VIEWER,
    );
    assert.equal(folderShare.permission, SharePermission.VIEWER);

    await assert.rejects(
      () => shareFileWithUser(rootFile.id, owner.id, owner.id, SharePermission.VIEWER),
      (err: unknown) => err instanceof AppError && err.code === 'SELF_SHARE_NOT_ALLOWED',
    );
    console.log('   ✔ Sharing permissions and constraints verified');

    console.log('7. Testing folder contents query & cascading storage reclamation...');
    const deepContents = await getFolderContents(owner.id, deepFolder.id);
    assert.equal(deepContents.files.length, 1);
    assert.equal(deepContents.files[0]?.id, nestedFile.id);

    const reclaimedFromFolder = await deleteFolderSubtreeWithStorageUpdate(rootFolder.id, owner.id);
    assert.equal(reclaimedFromFolder, 500n);

    await deleteFileWithStorageUpdate(rootFile.id, owner.id);
    const ownerAfterDeletes = await prisma.user.findUniqueOrThrow({ where: { id: owner.id } });
    assert.equal(ownerAfterDeletes.storageUsed, 0n);
    console.log('   ✔ Cascading deletes and storageUsed reclamation verified (0 bytes remaining)');

    console.log('\nAll Phase 2 PostgreSQL + Prisma database tests passed!');
  } finally {
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }
    await disconnectDatabase();
  }
};

runDatabaseTests().catch((error) => {
  console.error('Database test failed:', error);
  process.exit(1);
});
