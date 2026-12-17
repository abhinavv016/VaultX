import crypto from 'node:crypto';
import { Prisma, type File } from '@prisma/client';
import { prisma, withDbRetry } from '../config/database.js';
import type { AuthenticatedUser } from '../types/auth.types.js';
import type {
  CompleteUploadRequestInput,
  DownloadUrlResponse,
  FileCategory,
  ListFilesQueryInput,
  PaginatedFilesResponse,
  SerializedFileMetadata,
  UploadUrlRequestInput,
  UploadUrlResponse,
  UserStorageSummary,
} from '../types/file.types.js';
import { AppError } from '../utils/AppError.js';
import {
  MAX_FILE_SIZE_BYTES,
  assertUserObjectKeyOwnership,
  sanitizeObjectKeySegment,
  validateMimeType,
} from '../validators/file.validator.js';
import { createFileWithQuotaCheck } from './storageDatabase.service.js';
import { TigrisStorageService, tigrisService } from './tigris.service.js';

export const serializeFileMetadata = (file: File): SerializedFileMetadata => ({
  id: file.id,
  name: file.name,
  originalName: file.originalName,
  objectKey: file.s3Key,
  bucket: file.s3Bucket,
  mimeType: file.mimeType,
  size: file.size.toString(),
  checksum: file.checksum,
  ownerId: file.ownerId,
  folderId: file.folderId,
  storageProvider: file.storageProvider,
  createdAt: file.createdAt.toISOString(),
  updatedAt: file.updatedAt.toISOString(),
});

const assertTargetFolderWritable = async (
  folderId: string | null,
  ownerId: string,
): Promise<void> => {
  if (!folderId) {
    return;
  }

  const folder = await withDbRetry(() =>
    prisma.folder.findUnique({
      where: { id: folderId },
      select: { id: true, ownerId: true },
    }),
  );

  if (!folder) {
    throw new AppError('Target folder not found', 404, 'FOLDER_NOT_FOUND');
  }

  if (folder.ownerId !== ownerId) {
    throw new AppError('Forbidden: cannot upload into another user folder', 403, 'FORBIDDEN');
  }
};

const assertUniqueFileNameInFolder = async (
  ownerId: string,
  folderId: string | null,
  fileName: string,
): Promise<void> => {
  const existing = await withDbRetry(() =>
    prisma.file.findFirst({
      where: {
        ownerId,
        folderId,
        name: fileName,
      },
      select: { id: true },
    }),
  );

  if (existing) {
    throw new AppError(
      `A file named "${fileName}" already exists in this location`,
      409,
      'FILE_ALREADY_EXISTS',
    );
  }
};

export const requestPresignedUploadUrl = async (
  user: AuthenticatedUser,
  input: UploadUrlRequestInput,
  storage: TigrisStorageService = tigrisService,
): Promise<UploadUrlResponse> => {
  const requestedSize = BigInt(input.size);
  if (user.storageUsed + requestedSize > user.storageLimit) {
    throw new AppError('Storage quota exceeded', 413, 'STORAGE_QUOTA_EXCEEDED');
  }

  await assertTargetFolderWritable(input.folderId, user.id);
  await assertUniqueFileNameInFolder(user.id, input.folderId, input.originalName);

  const objectKey = `users/${user.id}/${crypto.randomUUID()}-${sanitizeObjectKeySegment(input.originalName)}`;
  const { url, expiresInSeconds } = await storage.generatePresignedUploadUrl({
    key: objectKey,
    contentType: input.mimeType,
    contentLength: input.size,
  });

  return {
    uploadUrl: url,
    objectKey,
    expiresInSeconds,
    requiredHeaders: {
      'Content-Type': input.mimeType,
      'Content-Length': String(input.size),
    },
  };
};

const cleanupOrphanObject = async (
  storage: TigrisStorageService,
  objectKey: string,
): Promise<void> => {
  try {
    await storage.deleteObject(objectKey);
  } catch (cleanupError) {
    console.error(`[Tigris] Failed to clean up rejected upload "${objectKey}":`, cleanupError);
  }
};

export const completeDirectUpload = async (
  user: AuthenticatedUser,
  input: CompleteUploadRequestInput,
  storage: TigrisStorageService = tigrisService,
): Promise<SerializedFileMetadata> => {
  assertUserObjectKeyOwnership(input.objectKey, user.id);

  const existingByKey = await withDbRetry(() =>
    prisma.file.findUnique({
      where: { s3Key: input.objectKey },
      select: { id: true },
    }),
  );

  if (existingByKey) {
    throw new AppError('This uploaded object has already been registered', 409, 'DUPLICATE_UPLOAD');
  }

  const head = await storage.getObjectMetadata(input.objectKey);

  if (!Number.isInteger(head.contentLength) || head.contentLength <= 0) {
    await cleanupOrphanObject(storage, input.objectKey);
    throw new AppError('Uploaded object cannot be empty', 400, 'INVALID_UPLOADED_SIZE');
  }

  if (head.contentLength > MAX_FILE_SIZE_BYTES) {
    await cleanupOrphanObject(storage, input.objectKey);
    throw new AppError(
      `Uploaded object exceeds maximum allowed size of ${MAX_FILE_SIZE_BYTES} bytes`,
      400,
      'FILE_TOO_LARGE',
    );
  }

  let verifiedMimeType: string;
  try {
    verifiedMimeType = validateMimeType(head.contentType || 'application/octet-stream');
  } catch {
    verifiedMimeType = 'application/octet-stream';
  }

  try {
    const resolvedChecksum = input.checksum ?? (head.eTag ? head.eTag.replace(/"/g, '') : null);

    const file = await createFileWithQuotaCheck({
      ownerId: user.id,
      folderId: input.folderId,
      name: input.originalName,
      originalName: input.originalName,
      mimeType: verifiedMimeType,
      size: BigInt(head.contentLength),
      s3Key: input.objectKey,
      s3Bucket: storage.getBucketName(),
      checksum: resolvedChecksum,
    });

    return serializeFileMetadata(file);
  } catch (error) {
    // Clean up orphaned object in Tigris if DB registration fails (e.g., quota exceeded or conflict).
    await cleanupOrphanObject(storage, input.objectKey);

    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError(
        `A file named "${input.originalName}" already exists in this location`,
        409,
        'FILE_ALREADY_EXISTS',
      );
    }
    throw error;
  }
};

export const createPresignedDownloadUrl = async (
  fileId: string,
  storage: TigrisStorageService = tigrisService,
): Promise<DownloadUrlResponse> => {
  const file = await withDbRetry(() =>
    prisma.file.findUnique({
      where: { id: fileId },
    }),
  );

  if (!file) {
    throw new AppError('File not found', 404, 'FILE_NOT_FOUND');
  }

  const exists = await storage.objectExists(file.s3Key);
  if (!exists) {
    throw new AppError(
      'File object is missing from Tigris storage',
      404,
      'STORAGE_OBJECT_NOT_FOUND',
    );
  }

  const { url, expiresInSeconds } = await storage.generatePresignedDownloadUrl({
    key: file.s3Key,
    fileName: file.originalName,
    contentType: file.mimeType,
  });

  return {
    downloadUrl: url,
    fileId: file.id,
    fileName: file.originalName,
    mimeType: file.mimeType,
    expiresInSeconds,
  };
};

const DOCUMENT_EXACT_MIMES = [
  'application/pdf',
  'application/json',
  'application/xml',
  'application/rtf',
  'application/msword',
  'application/vnd.ms-excel',
  'application/vnd.ms-powerpoint',
  'application/csv',
] as const;

const DOCUMENT_PREFIX_MIMES = [
  'text/',
  'application/vnd.openxmlformats-officedocument.',
  'application/vnd.oasis.opendocument.',
] as const;

const buildDocumentConditions = (): Prisma.FileWhereInput[] => [
  ...DOCUMENT_EXACT_MIMES.map((mime) => ({ mimeType: mime })),
  ...DOCUMENT_PREFIX_MIMES.map((prefix) => ({ mimeType: { startsWith: prefix } })),
];

const buildCategoryWhere = (category?: FileCategory): Prisma.FileWhereInput | undefined => {
  if (!category || category === 'all') {
    return undefined;
  }
  if (category === 'images') {
    return { mimeType: { startsWith: 'image/' } };
  }
  if (category === 'videos') {
    return { mimeType: { startsWith: 'video/' } };
  }
  if (category === 'audio') {
    return { mimeType: { startsWith: 'audio/' } };
  }
  if (category === 'documents') {
    return { OR: buildDocumentConditions() };
  }
  return {
    NOT: {
      OR: [
        { mimeType: { startsWith: 'image/' } },
        { mimeType: { startsWith: 'video/' } },
        { mimeType: { startsWith: 'audio/' } },
        ...buildDocumentConditions(),
      ],
    },
  };
};

export const classifyMimeType = (mimeType: string): Exclude<FileCategory, 'all'> => {
  const normalized = mimeType.toLowerCase();
  if (normalized.startsWith('image/')) return 'images';
  if (normalized.startsWith('video/')) return 'videos';
  if (normalized.startsWith('audio/')) return 'audio';
  if (
    (DOCUMENT_EXACT_MIMES as readonly string[]).includes(normalized) ||
    DOCUMENT_PREFIX_MIMES.some((prefix) => normalized.startsWith(prefix))
  ) {
    return 'documents';
  }
  return 'other';
};

export const listUserFiles = async (
  ownerId: string,
  query: ListFilesQueryInput,
): Promise<PaginatedFilesResponse> => {
  const categoryFilter = buildCategoryWhere(query.category);
  const where: Prisma.FileWhereInput = {
    ownerId,
    ...(query.folderId !== undefined ? { folderId: query.folderId } : {}),
    ...(categoryFilter ?? {}),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { originalName: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.limit;

  const [totalItems, files] = await withDbRetry(() =>
    Promise.all([
      prisma.file.count({ where }),
      prisma.file.findMany({
        where,
        orderBy: { [query.sortBy]: query.sortOrder },
        skip,
        take: query.limit,
      }),
    ]),
  );

  const totalPages = Math.max(1, Math.ceil(totalItems / query.limit));

  return {
    files: files.map(serializeFileMetadata),
    pagination: {
      page: query.page,
      limit: query.limit,
      totalItems,
      totalPages,
      hasNextPage: query.page < totalPages,
      hasPreviousPage: query.page > 1,
    },
  };
};

export const renameUserFile = async (
  fileId: string,
  ownerId: string,
  newName: string,
): Promise<SerializedFileMetadata> => {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.file.findUnique({
      where: { id: fileId },
      select: { id: true, ownerId: true, folderId: true, name: true },
    });

    if (!existing) {
      throw new AppError('File not found', 404, 'FILE_NOT_FOUND');
    }

    if (existing.ownerId !== ownerId) {
      throw new AppError('Forbidden: only the file owner can rename this file', 403, 'FORBIDDEN');
    }

    if (existing.name === newName) {
      const unchanged = await tx.file.findUniqueOrThrow({ where: { id: fileId } });
      return serializeFileMetadata(unchanged);
    }

    const duplicate = await tx.file.findFirst({
      where: {
        ownerId,
        folderId: existing.folderId,
        name: newName,
        id: { not: fileId },
      },
      select: { id: true },
    });

    if (duplicate) {
      throw new AppError(
        `A file named "${newName}" already exists in this location`,
        409,
        'FILE_ALREADY_EXISTS',
      );
    }

    const updated = await tx.file.update({
      where: { id: fileId },
      data: { name: newName },
    });

    return serializeFileMetadata(updated);
  });
};

export const moveUserFile = async (
  fileId: string,
  ownerId: string,
  targetFolderId: string | null,
): Promise<SerializedFileMetadata> => {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.file.findUnique({
      where: { id: fileId },
      select: { id: true, ownerId: true, folderId: true, name: true },
    });

    if (!existing) {
      throw new AppError('File not found', 404, 'FILE_NOT_FOUND');
    }

    if (existing.ownerId !== ownerId) {
      throw new AppError('Forbidden: only the file owner can move this file', 403, 'FORBIDDEN');
    }

    if (existing.folderId === targetFolderId) {
      const unchanged = await tx.file.findUniqueOrThrow({ where: { id: fileId } });
      return serializeFileMetadata(unchanged);
    }

    if (targetFolderId !== null) {
      const targetFolder = await tx.folder.findUnique({
        where: { id: targetFolderId },
        select: { id: true, ownerId: true },
      });

      if (!targetFolder) {
        throw new AppError('Target folder not found', 404, 'FOLDER_NOT_FOUND');
      }

      if (targetFolder.ownerId !== ownerId) {
        throw new AppError(
          'Forbidden: cannot move file into another user folder',
          403,
          'FORBIDDEN',
        );
      }
    }

    const duplicate = await tx.file.findFirst({
      where: {
        ownerId,
        folderId: targetFolderId,
        name: existing.name,
        id: { not: fileId },
      },
      select: { id: true },
    });

    if (duplicate) {
      throw new AppError(
        `A file named "${existing.name}" already exists in the destination folder`,
        409,
        'FILE_ALREADY_EXISTS',
      );
    }

    const moved = await tx.file.update({
      where: { id: fileId },
      data: { folderId: targetFolderId },
    });

    return serializeFileMetadata(moved);
  });
};

export const getUserStorageSummary = async (ownerId: string): Promise<UserStorageSummary> => {
  const [totalFolders, files] = await withDbRetry(() =>
    Promise.all([
      prisma.folder.count({ where: { ownerId } }),
      prisma.file.findMany({
        where: { ownerId },
        select: { mimeType: true, size: true },
      }),
    ]),
  );

  const buckets: Record<Exclude<FileCategory, 'all'>, { count: number; bytes: bigint }> = {
    images: { count: 0, bytes: 0n },
    videos: { count: 0, bytes: 0n },
    documents: { count: 0, bytes: 0n },
    audio: { count: 0, bytes: 0n },
    other: { count: 0, bytes: 0n },
  };

  for (const file of files) {
    const category = classifyMimeType(file.mimeType);
    buckets[category].count += 1;
    buckets[category].bytes += file.size;
  }

  return {
    totalFiles: files.length,
    totalFolders,
    categories: {
      images: { count: buckets.images.count, totalBytes: buckets.images.bytes.toString() },
      videos: { count: buckets.videos.count, totalBytes: buckets.videos.bytes.toString() },
      documents: { count: buckets.documents.count, totalBytes: buckets.documents.bytes.toString() },
      audio: { count: buckets.audio.count, totalBytes: buckets.audio.bytes.toString() },
      other: { count: buckets.other.count, totalBytes: buckets.other.bytes.toString() },
    },
  };
};

export const getFileMetadataById = async (fileId: string): Promise<SerializedFileMetadata> => {
  const file = await withDbRetry(() =>
    prisma.file.findUnique({
      where: { id: fileId },
    }),
  );

  if (!file) {
    throw new AppError('File not found', 404, 'FILE_NOT_FOUND');
  }

  return serializeFileMetadata(file);
};

export const deleteFileAndObject = async (
  fileId: string,
  ownerId: string,
  storage: TigrisStorageService = tigrisService,
): Promise<{ deletedFileId: string }> => {
  return prisma.$transaction(
    async (tx) => {
      const file = await tx.file.findUnique({
        where: { id: fileId },
        select: { id: true, ownerId: true, size: true, s3Key: true },
      });

      if (!file) {
        throw new AppError('File not found', 404, 'FILE_NOT_FOUND');
      }

      if (file.ownerId !== ownerId) {
        throw new AppError('Forbidden: only the file owner can delete this file', 403, 'FORBIDDEN');
      }

      await tx.file.delete({ where: { id: file.id } });
      await tx.user.update({
        where: { id: ownerId },
        data: {
          storageUsed: { decrement: file.size },
        },
      });

      // Delete from Tigris before committing so DB rolls back if storage deletion fails.
      await storage.deleteObject(file.s3Key);

      return { deletedFileId: file.id };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
};
