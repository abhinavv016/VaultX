import type { CompleteUploadRequestInput, UploadUrlRequestInput } from '../types/file.types.js';
import { AppError } from '../utils/AppError.js';
import { assertAllowedBodyKeys, assertValidUuid } from './common.validator.js';

export const MAX_FILE_SIZE_BYTES = 100 * 1024 * 1024; // 100 MiB

const MIME_TYPE_REGEX = /^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/i;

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

export const validateCompleteUploadRequest = (body: unknown): CompleteUploadRequestInput => {
  const record = assertAllowedBodyKeys(body, ['objectKey', 'originalName', 'folderId']);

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
