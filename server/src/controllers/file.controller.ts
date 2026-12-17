import type { Request, Response } from 'express';
import {
  completeDirectUpload,
  createPresignedDownloadUrl,
  deleteFileAndObject,
  getFileMetadataById,
  getUserStorageSummary,
  listUserFiles,
  moveUserFile,
  renameUserFile,
  requestPresignedUploadUrl,
} from '../services/file.service.js';
import type { TigrisStorageService } from '../services/tigris.service.js';
import type { ApiResponse } from '../types/api.types.js';
import type {
  DownloadUrlResponse,
  PaginatedFilesResponse,
  SerializedFileMetadata,
  UploadUrlResponse,
  UserStorageSummary,
} from '../types/file.types.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { assertValidUuid } from '../validators/common.validator.js';
import {
  validateCompleteUploadRequest,
  validateListFilesQuery,
  validateMoveFileRequest,
  validateRenameFileRequest,
  validateUploadUrlRequest,
} from '../validators/file.validator.js';

export const createFileController = (storage?: TigrisStorageService) => ({
  getUploadUrl: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.authUser) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    const input = validateUploadUrlRequest(req.body);
    const result = await requestPresignedUploadUrl(req.authUser, input, storage);

    const response: ApiResponse<UploadUrlResponse> = {
      success: true,
      message: 'Presigned upload URL generated successfully',
      data: result,
      timestamp: new Date().toISOString(),
    };

    res.status(200).json(response);
  }),

  completeUpload: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.authUser) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    const input = validateCompleteUploadRequest(req.body);
    const fileMetadata = await completeDirectUpload(req.authUser, input, storage);

    const response: ApiResponse<SerializedFileMetadata> = {
      success: true,
      message: 'File upload verified and registered successfully',
      data: fileMetadata,
      timestamp: new Date().toISOString(),
    };

    res.status(201).json(response);
  }),

  getDownloadUrl: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const fileId = assertValidUuid(req.params.fileId, 'fileId');
    const result = await createPresignedDownloadUrl(fileId, storage);

    const response: ApiResponse<DownloadUrlResponse> = {
      success: true,
      message: 'Presigned download URL generated successfully',
      data: result,
      timestamp: new Date().toISOString(),
    };

    res.status(200).json(response);
  }),

  getMetadata: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const fileId = assertValidUuid(req.params.fileId, 'fileId');
    const metadata = await getFileMetadataById(fileId);

    const response: ApiResponse<SerializedFileMetadata> = {
      success: true,
      message: 'File metadata retrieved successfully',
      data: metadata,
      timestamp: new Date().toISOString(),
    };

    res.status(200).json(response);
  }),

  listFiles: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.authUser) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    const query = validateListFilesQuery(req.query as Record<string, unknown>);
    const result = await listUserFiles(req.authUser.id, query);

    const response: ApiResponse<PaginatedFilesResponse> = {
      success: true,
      message: 'Files retrieved successfully',
      data: result,
      timestamp: new Date().toISOString(),
    };

    res.status(200).json(response);
  }),

  renameFile: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.authUser) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    const fileId = assertValidUuid(req.params.fileId, 'fileId');
    const { name } = validateRenameFileRequest(req.body);
    const updated = await renameUserFile(fileId, req.authUser.id, name);

    const response: ApiResponse<SerializedFileMetadata> = {
      success: true,
      message: 'File renamed successfully',
      data: updated,
      timestamp: new Date().toISOString(),
    };

    res.status(200).json(response);
  }),

  getSummary: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.authUser) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    const summary = await getUserStorageSummary(req.authUser.id);

    const response: ApiResponse<UserStorageSummary> = {
      success: true,
      message: 'Storage summary retrieved successfully',
      data: summary,
      timestamp: new Date().toISOString(),
    };

    res.status(200).json(response);
  }),

  moveFile: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.authUser) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    const fileId = assertValidUuid(req.params.fileId, 'fileId');
    const { folderId } = validateMoveFileRequest(req.body);
    const moved = await moveUserFile(fileId, req.authUser.id, folderId);

    const response: ApiResponse<SerializedFileMetadata> = {
      success: true,
      message: 'File moved successfully',
      data: moved,
      timestamp: new Date().toISOString(),
    };

    res.status(200).json(response);
  }),

  deleteFile: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.authUser) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    const fileId = assertValidUuid(req.params.fileId, 'fileId');
    const result = await deleteFileAndObject(fileId, req.authUser.id, storage);

    const response: ApiResponse<{ deletedFileId: string }> = {
      success: true,
      message: 'File deleted successfully from storage and database',
      data: result,
      timestamp: new Date().toISOString(),
    };

    res.status(200).json(response);
  }),
});

export const fileController = createFileController();
