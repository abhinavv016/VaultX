import { Prisma, SharePermission, type File, type Folder, type User } from '@prisma/client';
import { prisma } from '../config/database.js';
import { AppError } from '../utils/AppError.js';

export interface CreateUserInput {
  clerkId: string;
  email: string;
  name?: string | null;
  profileImage?: string | null;
  storageLimit?: bigint;
}

export interface CreateFileInput {
  ownerId: string;
  folderId?: string | null;
  name: string;
  originalName: string;
  mimeType: string;
  size: bigint;
  s3Key: string;
  s3Bucket: string;
  checksum?: string | null;
}

export interface CreateFolderInput {
  ownerId: string;
  name: string;
  parentFolderId?: string | null;
}

export const upsertUser = async (input: CreateUserInput): Promise<User> => {
  return prisma.user.upsert({
    where: { clerkId: input.clerkId },
    update: {
      email: input.email,
      name: input.name ?? null,
      profileImage: input.profileImage ?? null,
    },
    create: {
      clerkId: input.clerkId,
      email: input.email,
      name: input.name ?? null,
      profileImage: input.profileImage ?? null,
      ...(input.storageLimit !== undefined ? { storageLimit: input.storageLimit } : {}),
    },
  });
};

export const createFolder = async (input: CreateFolderInput): Promise<Folder> => {
  return prisma.$transaction(async (tx) => {
    if (input.parentFolderId) {
      const parent = await tx.folder.findUnique({
        where: { id: input.parentFolderId },
        select: { id: true, ownerId: true },
      });

      if (!parent) {
        throw new AppError('Parent folder not found', 404, 'PARENT_FOLDER_NOT_FOUND');
      }

      if (parent.ownerId !== input.ownerId) {
        throw new AppError('Cannot create folder inside another user folder', 403, 'FORBIDDEN');
      }
    }

    return tx.folder.create({
      data: {
        name: input.name,
        ownerId: input.ownerId,
        parentFolderId: input.parentFolderId ?? null,
      },
    });
  });
};

/**
 * Moves a folder under a new parent (or root when newParentFolderId is null)
 * while explicitly guarding against circular folder hierarchies inside a transaction.
 */
export const moveFolder = async (
  folderId: string,
  ownerId: string,
  newParentFolderId: string | null,
): Promise<Folder> => {
  return prisma.$transaction(async (tx) => {
    const folder = await tx.folder.findUnique({
      where: { id: folderId },
      select: { id: true, ownerId: true },
    });

    if (!folder) {
      throw new AppError('Folder not found', 404, 'FOLDER_NOT_FOUND');
    }

    if (folder.ownerId !== ownerId) {
      throw new AppError('Forbidden', 403, 'FORBIDDEN');
    }

    if (newParentFolderId === folderId) {
      throw new AppError('A folder cannot be its own parent', 400, 'CIRCULAR_FOLDER_HIERARCHY');
    }

    if (newParentFolderId !== null) {
      const targetParent = await tx.folder.findUnique({
        where: { id: newParentFolderId },
        select: { id: true, ownerId: true },
      });

      if (!targetParent) {
        throw new AppError('Target parent folder not found', 404, 'PARENT_FOLDER_NOT_FOUND');
      }

      if (targetParent.ownerId !== ownerId) {
        throw new AppError('Forbidden', 403, 'FORBIDDEN');
      }

      // Walk ancestors from targetParent upward to ensure folderId is never encountered.
      let cursorId: string | null = newParentFolderId;
      while (cursorId !== null) {
        if (cursorId === folderId) {
          throw new AppError(
            'Circular folder relationship detected: cannot move folder into its descendant',
            400,
            'CIRCULAR_FOLDER_HIERARCHY',
          );
        }

        const ancestor: { parentFolderId: string | null } | null = await tx.folder.findUnique({
          where: { id: cursorId },
          select: { parentFolderId: true },
        });
        cursorId = ancestor?.parentFolderId ?? null;
      }
    }

    return tx.folder.update({
      where: { id: folderId },
      data: { parentFolderId: newParentFolderId },
    });
  });
};

/**
 * Atomically enforces storage quota, inserts the file record, and increments user.storageUsed.
 */
export const createFileWithQuotaCheck = async (input: CreateFileInput): Promise<File> => {
  if (input.size < 0n) {
    throw new AppError('File size cannot be negative', 400, 'INVALID_FILE_SIZE');
  }

  return prisma.$transaction(
    async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: input.ownerId },
        select: { id: true, storageUsed: true, storageLimit: true },
      });

      if (!user) {
        throw new AppError('Owner user not found', 404, 'USER_NOT_FOUND');
      }

      if (user.storageUsed + input.size > user.storageLimit) {
        throw new AppError('Storage quota exceeded', 413, 'STORAGE_QUOTA_EXCEEDED');
      }

      if (input.folderId) {
        const folder = await tx.folder.findUnique({
          where: { id: input.folderId },
          select: { id: true, ownerId: true },
        });

        if (!folder) {
          throw new AppError('Target folder not found', 404, 'FOLDER_NOT_FOUND');
        }

        if (folder.ownerId !== input.ownerId) {
          throw new AppError('Forbidden', 403, 'FORBIDDEN');
        }
      }

      const file = await tx.file.create({
        data: {
          name: input.name,
          originalName: input.originalName,
          mimeType: input.mimeType,
          size: input.size,
          s3Key: input.s3Key,
          s3Bucket: input.s3Bucket,
          checksum: input.checksum ?? null,
          ownerId: input.ownerId,
          folderId: input.folderId ?? null,
        },
      });

      await tx.user.update({
        where: { id: input.ownerId },
        data: {
          storageUsed: { increment: input.size },
        },
      });

      return file;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
};

/**
 * Atomically deletes a file and decrements user.storageUsed.
 */
export const deleteFileWithStorageUpdate = async (
  fileId: string,
  ownerId: string,
): Promise<void> => {
  await prisma.$transaction(
    async (tx) => {
      const file = await tx.file.findUnique({
        where: { id: fileId },
        select: { id: true, ownerId: true, size: true },
      });

      if (!file) {
        throw new AppError('File not found', 404, 'FILE_NOT_FOUND');
      }

      if (file.ownerId !== ownerId) {
        throw new AppError('Forbidden', 403, 'FORBIDDEN');
      }

      await tx.file.delete({ where: { id: fileId } });

      await tx.user.update({
        where: { id: ownerId },
        data: {
          storageUsed: { decrement: file.size },
        },
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
};

/**
 * Atomically computes total bytes across all files in a folder subtree,
 * deletes the folder (cascading subfolders, files, and shares), and decrements user.storageUsed.
 */
export const deleteFolderSubtreeWithStorageUpdate = async (
  folderId: string,
  ownerId: string,
): Promise<bigint> => {
  return prisma.$transaction(
    async (tx) => {
      const folder = await tx.folder.findUnique({
        where: { id: folderId },
        select: { id: true, ownerId: true },
      });

      if (!folder) {
        throw new AppError('Folder not found', 404, 'FOLDER_NOT_FOUND');
      }

      if (folder.ownerId !== ownerId) {
        throw new AppError('Forbidden', 403, 'FORBIDDEN');
      }

      const [aggregate] = await tx.$queryRaw<Array<{ total_bytes: bigint }>>`
        WITH RECURSIVE folder_tree AS (
          SELECT id FROM folders WHERE id = ${folderId}::uuid
          UNION ALL
          SELECT f.id FROM folders f
          INNER JOIN folder_tree ft ON f.parent_folder_id = ft.id
        )
        SELECT COALESCE(SUM(fi.size), 0)::bigint AS total_bytes
        FROM files fi
        INNER JOIN folder_tree ft ON fi.folder_id = ft.id
      `;

      const reclaimedBytes = aggregate?.total_bytes ?? 0n;

      await tx.folder.delete({ where: { id: folderId } });

      if (reclaimedBytes > 0n) {
        await tx.user.update({
          where: { id: ownerId },
          data: {
            storageUsed: { decrement: reclaimedBytes },
          },
        });
      }

      return reclaimedBytes;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
};

export const shareFileWithUser = async (
  fileId: string,
  sharedById: string,
  sharedWithId: string,
  permission: SharePermission = SharePermission.VIEWER,
) => {
  if (sharedById === sharedWithId) {
    throw new AppError('Cannot share a file with yourself', 400, 'SELF_SHARE_NOT_ALLOWED');
  }

  return prisma.fileShare.upsert({
    where: {
      fileId_sharedWithId: {
        fileId,
        sharedWithId,
      },
    },
    update: { permission },
    create: {
      fileId,
      sharedById,
      sharedWithId,
      permission,
    },
  });
};

export const shareFolderWithUser = async (
  folderId: string,
  sharedById: string,
  sharedWithId: string,
  permission: SharePermission = SharePermission.VIEWER,
) => {
  if (sharedById === sharedWithId) {
    throw new AppError('Cannot share a folder with yourself', 400, 'SELF_SHARE_NOT_ALLOWED');
  }

  return prisma.folderShare.upsert({
    where: {
      folderId_sharedWithId: {
        folderId,
        sharedWithId,
      },
    },
    update: { permission },
    create: {
      folderId,
      sharedById,
      sharedWithId,
      permission,
    },
  });
};

export const getFolderContents = async (ownerId: string, folderId: string | null) => {
  const [subfolders, files] = await Promise.all([
    prisma.folder.findMany({
      where: { ownerId, parentFolderId: folderId },
      orderBy: { name: 'asc' },
    }),
    prisma.file.findMany({
      where: { ownerId, folderId },
      orderBy: { name: 'asc' },
    }),
  ]);

  return { subfolders, files };
};
