import { Prisma, type Folder } from '@prisma/client';
import { prisma, withDbRetry } from '../config/database.js';
import type {
  FolderBreadcrumb,
  FolderDetailsResponse,
  ListFoldersQueryInput,
  SerializedFolder,
} from '../types/folder.types.js';
import { AppError } from '../utils/AppError.js';
import { createFolder, moveFolder } from './storageDatabase.service.js';
import { TigrisStorageService, tigrisService } from './tigris.service.js';

type FolderWithCounts = Folder & {
  _count?: {
    subfolders: number;
    files: number;
  };
};

export const serializeFolder = (folder: FolderWithCounts): SerializedFolder => ({
  id: folder.id,
  name: folder.name,
  ownerId: folder.ownerId,
  parentFolderId: folder.parentFolderId,
  subfolderCount: folder._count?.subfolders ?? 0,
  fileCount: folder._count?.files ?? 0,
  createdAt: folder.createdAt.toISOString(),
  updatedAt: folder.updatedAt.toISOString(),
});

export const listUserFolders = async (
  ownerId: string,
  query: ListFoldersQueryInput,
): Promise<SerializedFolder[]> => {
  const where: Prisma.FolderWhereInput = {
    ownerId,
    ...(query.parentFolderId !== undefined ? { parentFolderId: query.parentFolderId } : {}),
    ...(query.search
      ? {
          name: { contains: query.search, mode: 'insensitive' },
        }
      : {}),
  };

  const folders = await withDbRetry(() =>
    prisma.folder.findMany({
      where,
      include: {
        _count: {
          select: {
            subfolders: true,
            files: true,
          },
        },
      },
      orderBy: { name: 'asc' },
    }),
  );

  return folders.map(serializeFolder);
};

export const getFolderDetails = async (folderId: string): Promise<FolderDetailsResponse> => {
  const folder = await withDbRetry(() =>
    prisma.folder.findUnique({
      where: { id: folderId },
      include: {
        _count: {
          select: {
            subfolders: true,
            files: true,
          },
        },
      },
    }),
  );

  if (!folder) {
    throw new AppError('Folder not found', 404, 'FOLDER_NOT_FOUND');
  }

  const ancestorRows = await withDbRetry(
    () =>
      prisma.$queryRaw<Array<{ id: string; name: string; depth: number }>>`
      WITH RECURSIVE ancestors AS (
        SELECT id, name, parent_folder_id, 0 AS depth
        FROM folders
        WHERE id = ${folderId}::uuid
        UNION ALL
        SELECT f.id, f.name, f.parent_folder_id, a.depth + 1
        FROM folders f
        INNER JOIN ancestors a ON f.id = a.parent_folder_id
      )
      SELECT id, name, depth
      FROM ancestors
      ORDER BY depth DESC
    `,
  );

  const breadcrumbs: FolderBreadcrumb[] = ancestorRows.map((row) => ({
    id: row.id,
    name: row.name,
  }));

  return {
    folder: serializeFolder(folder),
    breadcrumbs,
  };
};

export const createUserFolder = async (
  ownerId: string,
  name: string,
  parentFolderId: string | null,
): Promise<SerializedFolder> => {
  try {
    const folder = await createFolder({
      ownerId,
      name,
      parentFolderId,
    });

    return serializeFolder(folder);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError(
        `A folder named "${name}" already exists in this location`,
        409,
        'FOLDER_ALREADY_EXISTS',
      );
    }
    throw error;
  }
};

export const renameUserFolder = async (
  folderId: string,
  ownerId: string,
  newName: string,
): Promise<SerializedFolder> => {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.folder.findUnique({
      where: { id: folderId },
      select: { id: true, ownerId: true, parentFolderId: true, name: true },
    });

    if (!existing) {
      throw new AppError('Folder not found', 404, 'FOLDER_NOT_FOUND');
    }

    if (existing.ownerId !== ownerId) {
      throw new AppError(
        'Forbidden: only the folder owner can rename this folder',
        403,
        'FORBIDDEN',
      );
    }

    if (existing.name === newName) {
      const unchanged = await tx.folder.findUniqueOrThrow({
        where: { id: folderId },
        include: { _count: { select: { subfolders: true, files: true } } },
      });
      return serializeFolder(unchanged);
    }

    const duplicate = await tx.folder.findFirst({
      where: {
        ownerId,
        parentFolderId: existing.parentFolderId,
        name: newName,
        id: { not: folderId },
      },
      select: { id: true },
    });

    if (duplicate) {
      throw new AppError(
        `A folder named "${newName}" already exists in this location`,
        409,
        'FOLDER_ALREADY_EXISTS',
      );
    }

    const updated = await tx.folder.update({
      where: { id: folderId },
      data: { name: newName },
      include: { _count: { select: { subfolders: true, files: true } } },
    });

    return serializeFolder(updated);
  });
};

export const moveUserFolder = async (
  folderId: string,
  ownerId: string,
  newParentFolderId: string | null,
): Promise<SerializedFolder> => {
  try {
    const moved = await moveFolder(folderId, ownerId, newParentFolderId);
    const withCounts = await withDbRetry(() =>
      prisma.folder.findUniqueOrThrow({
        where: { id: moved.id },
        include: { _count: { select: { subfolders: true, files: true } } },
      }),
    );
    return serializeFolder(withCounts);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError(
        'A folder with this name already exists in the destination folder',
        409,
        'FOLDER_ALREADY_EXISTS',
      );
    }
    throw error;
  }
};

export const deleteUserFolderAndObjects = async (
  folderId: string,
  ownerId: string,
  storage: TigrisStorageService = tigrisService,
): Promise<{ deletedFolderId: string; deletedFileCount: number; reclaimedBytes: string }> => {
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
        throw new AppError(
          'Forbidden: only the folder owner can delete this folder',
          403,
          'FORBIDDEN',
        );
      }

      const subtreeFiles = await tx.$queryRaw<Array<{ s3_key: string; size: bigint }>>`
        WITH RECURSIVE folder_tree AS (
          SELECT id FROM folders WHERE id = ${folderId}::uuid
          UNION ALL
          SELECT f.id FROM folders f
          INNER JOIN folder_tree ft ON f.parent_folder_id = ft.id
        )
        SELECT fi.s3_key, fi.size
        FROM files fi
        INNER JOIN folder_tree ft ON fi.folder_id = ft.id
      `;

      const reclaimedBytes = subtreeFiles.reduce((acc, item) => acc + item.size, 0n);

      await tx.folder.delete({ where: { id: folderId } });

      if (reclaimedBytes > 0n) {
        await tx.user.update({
          where: { id: ownerId },
          data: {
            storageUsed: { decrement: reclaimedBytes },
          },
        });
      }

      // Remove all Tigris objects in the subtree before committing so DB rolls back on storage failure.
      if (subtreeFiles.length > 0) {
        await Promise.all(subtreeFiles.map((file) => storage.deleteObject(file.s3_key)));
      }

      return {
        deletedFolderId: folderId,
        deletedFileCount: subtreeFiles.length,
        reclaimedBytes: reclaimedBytes.toString(),
      };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
};
