import type {
  CreateFolderRequestInput,
  ListFoldersQueryInput,
  MoveFolderRequestInput,
  RenameFolderRequestInput,
} from '../types/folder.types.js';
import { AppError } from '../utils/AppError.js';
import { assertAllowedBodyKeys, assertValidUuid } from './common.validator.js';
import { sanitizeOriginalFileName } from './file.validator.js';

const validateOptionalParentFolderId = (raw: unknown): string | null => {
  if (raw === undefined || raw === null || raw === '') {
    return null;
  }
  return assertValidUuid(raw, 'parentFolderId');
};

export const validateCreateFolderRequest = (body: unknown): CreateFolderRequestInput => {
  const record = assertAllowedBodyKeys(body, ['name', 'parentFolderId']);
  return {
    name: sanitizeOriginalFileName(record.name),
    parentFolderId: validateOptionalParentFolderId(record.parentFolderId),
  };
};

export const validateRenameFolderRequest = (body: unknown): RenameFolderRequestInput => {
  const record = assertAllowedBodyKeys(body, ['name']);
  return {
    name: sanitizeOriginalFileName(record.name),
  };
};

export const validateMoveFolderRequest = (body: unknown): MoveFolderRequestInput => {
  const record = assertAllowedBodyKeys(body, ['parentFolderId']);
  if (!('parentFolderId' in record)) {
    throw new AppError('parentFolderId is required (UUID or null)', 400, 'INVALID_BODY');
  }
  return {
    parentFolderId: validateOptionalParentFolderId(record.parentFolderId),
  };
};

export const validateListFoldersQuery = (query: Record<string, unknown>): ListFoldersQueryInput => {
  let parentFolderId: string | null | undefined = undefined;
  if (query.parentFolderId !== undefined && query.parentFolderId !== '') {
    if (query.parentFolderId === 'root' || query.parentFolderId === 'null') {
      parentFolderId = null;
    } else if (query.parentFolderId !== 'all') {
      parentFolderId = assertValidUuid(query.parentFolderId, 'parentFolderId');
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

  return {
    ...(parentFolderId !== undefined ? { parentFolderId } : {}),
    ...(search !== undefined ? { search } : {}),
  };
};
