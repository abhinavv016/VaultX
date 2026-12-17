import type {
  CompleteUploadRequestInput,
  FileCategory,
  FileSortField,
  ListFilesQueryInput,
  MoveFileRequestInput,
  RenameFileRequestInput,
  SortOrder,
  UploadUrlRequestInput,
} from '../types/file.types.js';
import { AppError } from '../utils/AppError.js';
import { assertAllowedBodyKeys, assertValidUuid } from './common.validator.js';

export const MAX_FILE_SIZE_BYTES = 100 * 1024 * 1024; // 100 MiB
export const DEFAULT_PAGE_LIMIT = 20;
export const MAX_PAGE_LIMIT = 100;

const MIME_TYPE_REGEX = /^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/i;
const CHECKSUM_REGEX = /^([a-f0-9]{64}|[A-Za-z0-9+/=]{16,128})$/i;

const hasControlChars = (value: string): boolean => {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
};

export const sanitizeOriginalFileName = (rawName: unknown): string => {
  if (typeof rawName !== 'string') {
    throw new AppError('originalName must be a string', 400, 'INVALID_FILENAME');
  }

  const trimmed = rawName.trim();
  if (trimmed.length === 0 || trimmed.length > 255) {
    throw new AppError(
      'originalName must be between 1 and 255 characters',
      400,
      'INVALID_FILENAME',
    );
  }

  if (
    hasControlChars(trimmed) ||
    trimmed.includes('/') ||
    trimmed.includes('\\') ||
    trimmed.includes('..') ||
    trimmed === '.'
  ) {
    throw new AppError('originalName contains invalid path characters', 400, 'INVALID_FILENAME');
  }

  return trimmed;
};

export const sanitizeObjectKeySegment = (fileName: string): string => {
  const sanitized = fileName.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/_+/g, '_');
  return sanitized.length > 0 ? sanitized.slice(0, 120) : 'file';
};

export const validateMimeType = (rawMime: unknown): string => {
  if (typeof rawMime !== 'string') {
    throw new AppError('mimeType must be a string', 400, 'INVALID_MIME_TYPE');
  }

  const normalized = rawMime.split(';')[0]?.trim().toLowerCase() ?? '';
  if (normalized.length === 0 || normalized.length > 127 || !MIME_TYPE_REGEX.test(normalized)) {
    throw new AppError('Invalid mimeType format', 400, 'INVALID_MIME_TYPE');
  }

  return normalized;
};

export const validateFileSize = (rawSize: unknown): number => {
  if (typeof rawSize !== 'number' || !Number.isInteger(rawSize) || rawSize <= 0) {
    throw new AppError('size must be a positive integer in bytes', 400, 'INVALID_FILE_SIZE');
  }

  if (rawSize > MAX_FILE_SIZE_BYTES) {
    throw new AppError(
      `File size exceeds maximum limit of ${MAX_FILE_SIZE_BYTES} bytes`,
      400,
      'FILE_TOO_LARGE',
    );
  }

  return rawSize;
};

const validateOptionalFolderId = (rawFolderId: unknown): string | null => {
  if (rawFolderId === undefined || rawFolderId === null) {
    return null;
  }
  return assertValidUuid(rawFolderId, 'folderId');
};

export const validateUploadUrlRequest = (body: unknown): UploadUrlRequestInput => {
  const record = assertAllowedBodyKeys(body, ['originalName', 'size', 'mimeType', 'folderId']);

  return {
    originalName: sanitizeOriginalFileName(record.originalName),
    size: validateFileSize(record.size),
    mimeType: validateMimeType(record.mimeType),
    folderId: validateOptionalFolderId(record.folderId),
  };
};

const validateOptionalChecksum = (rawChecksum: unknown): string | null => {
  if (rawChecksum === undefined || rawChecksum === null || rawChecksum === '') {
    return null;
  }
  if (typeof rawChecksum !== 'string' || !CHECKSUM_REGEX.test(rawChecksum.trim())) {
    throw new AppError(
      'checksum must be a valid SHA-256 hex digest or base64 hash',
      400,
      'INVALID_CHECKSUM',
    );
  }
  return rawChecksum.trim().toLowerCase();
};

export const validateCompleteUploadRequest = (body: unknown): CompleteUploadRequestInput => {
  const record = assertAllowedBodyKeys(body, ['objectKey', 'originalName', 'folderId', 'checksum']);

  if (typeof record.objectKey !== 'string' || record.objectKey.trim().length === 0) {
    throw new AppError('objectKey is required', 400, 'INVALID_OBJECT_KEY');
  }

  const objectKey = record.objectKey.trim();
  if (
    objectKey.startsWith('/') ||
    objectKey.includes('..') ||
    objectKey.includes('\\') ||
    hasControlChars(objectKey)
  ) {
    throw new AppError('Invalid objectKey format', 400, 'INVALID_OBJECT_KEY');
  }

  return {
    objectKey,
    originalName: sanitizeOriginalFileName(record.originalName),
    folderId: validateOptionalFolderId(record.folderId),
    checksum: validateOptionalChecksum(record.checksum),
  };
};

export const validateRenameFileRequest = (body: unknown): RenameFileRequestInput => {
  const record = assertAllowedBodyKeys(body, ['name']);
  return {
    name: sanitizeOriginalFileName(record.name),
  };
};

export const validateMoveFileRequest = (body: unknown): MoveFileRequestInput => {
  const record = assertAllowedBodyKeys(body, ['folderId']);
  if (!('folderId' in record)) {
    throw new AppError('folderId is required (UUID or null)', 400, 'INVALID_BODY');
  }
  return {
    folderId: validateOptionalFolderId(record.folderId),
  };
};

const parsePositiveIntQuery = (
  raw: unknown,
  fallback: number,
  field: string,
  max?: number,
): number => {
  if (raw === undefined || raw === '') {
    return fallback;
  }
  const str = typeof raw === 'string' ? raw : String(raw);
  const parsed = Number.parseInt(str, 10);
  if (!Number.isInteger(parsed) || parsed < 1 || String(parsed) !== str.trim()) {
    throw new AppError(`${field} must be a positive integer`, 400, 'INVALID_QUERY_PARAM');
  }
  if (max !== undefined && parsed > max) {
    throw new AppError(`${field} cannot exceed ${max}`, 400, 'INVALID_QUERY_PARAM');
  }
  return parsed;
};

export const validateListFilesQuery = (query: Record<string, unknown>): ListFilesQueryInput => {
  const page = parsePositiveIntQuery(query.page, 1, 'page');
  const limit = parsePositiveIntQuery(query.limit, DEFAULT_PAGE_LIMIT, 'limit', MAX_PAGE_LIMIT);

  let folderId: string | null | undefined = undefined;
  if (query.folderId !== undefined && query.folderId !== '') {
    if (query.folderId === 'root' || query.folderId === 'null') {
      folderId = null;
    } else {
      folderId = assertValidUuid(query.folderId, 'folderId');
    }
  }

  let search: string | undefined = undefined;
  if (query.search !== undefined && query.search !== '') {
    if (typeof query.search !== 'string') {
      throw new AppError('search must be a string', 400, 'INVALID_QUERY_PARAM');
    }
    const trimmed = query.search.trim();
    if (trimmed.length > 100) {
      throw new AppError('search cannot exceed 100 characters', 400, 'INVALID_QUERY_PARAM');
    }
    if (trimmed.length > 0) {
      search = trimmed;
    }
  }

  const allowedSortFields: readonly FileSortField[] = ['createdAt', 'name', 'size'];
  let sortBy: FileSortField = 'createdAt';
  if (query.sortBy !== undefined && query.sortBy !== '') {
    if (
      typeof query.sortBy !== 'string' ||
      !allowedSortFields.includes(query.sortBy as FileSortField)
    ) {
      throw new AppError(
        `sortBy must be one of: ${allowedSortFields.join(', ')}`,
        400,
        'INVALID_QUERY_PARAM',
      );
    }
    sortBy = query.sortBy as FileSortField;
  }

  let sortOrder: SortOrder = 'desc';
  if (query.sortOrder !== undefined && query.sortOrder !== '') {
    if (query.sortOrder !== 'asc' && query.sortOrder !== 'desc') {
      throw new AppError('sortOrder must be either "asc" or "desc"', 400, 'INVALID_QUERY_PARAM');
    }
    sortOrder = query.sortOrder;
  }

  const allowedCategories: readonly FileCategory[] = [
    'all',
    'images',
    'videos',
    'documents',
    'audio',
    'other',
  ];
  let category: FileCategory = 'all';
  if (query.category !== undefined && query.category !== '') {
    if (
      typeof query.category !== 'string' ||
      !allowedCategories.includes(query.category as FileCategory)
    ) {
      throw new AppError(
        `category must be one of: ${allowedCategories.join(', ')}`,
        400,
        'INVALID_QUERY_PARAM',
      );
    }
    category = query.category as FileCategory;
  }

  return {
    page,
    limit,
    ...(folderId !== undefined ? { folderId } : {}),
    category,
    ...(search !== undefined ? { search } : {}),
    sortBy,
    sortOrder,
  };
};

export const assertUserObjectKeyOwnership = (objectKey: string, userId: string): void => {
  const expectedPrefix = `users/${userId}/`;
  if (!objectKey.startsWith(expectedPrefix) || objectKey.length <= expectedPrefix.length) {
    throw new AppError(
      'Forbidden: objectKey does not belong to the authenticated user',
      403,
      'FORBIDDEN_OBJECT_KEY',
    );
  }
};
