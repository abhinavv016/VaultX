import type { Request, Response } from 'express';
import {
  createUserFolder,
  deleteUserFolderAndObjects,
  getFolderDetails,
  listUserFolders,
  moveUserFolder,
  renameUserFolder,
} from '../services/folder.service.js';
import type { TigrisStorageService } from '../services/tigris.service.js';
import type { ApiResponse } from '../types/api.types.js';
import type { FolderDetailsResponse, SerializedFolder } from '../types/folder.types.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { assertValidUuid } from '../validators/common.validator.js';
import {
  validateCreateFolderRequest,
  validateListFoldersQuery,
  validateMoveFolderRequest,
  validateRenameFolderRequest,
} from '../validators/folder.validator.js';

export const createFolderController = (storage?: TigrisStorageService) => ({
  listFolders: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.authUser) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    const query = validateListFoldersQuery(req.query as Record<string, unknown>);
    const folders = await listUserFolders(req.authUser.id, query);

    const response: ApiResponse<SerializedFolder[]> = {
      success: true,
      message: 'Folders retrieved successfully',
      data: folders,
      timestamp: new Date().toISOString(),
    };

    res.status(200).json(response);
  }),

  getFolder: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const folderId = assertValidUuid(req.params.folderId, 'folderId');
    const details = await getFolderDetails(folderId);

    const response: ApiResponse<FolderDetailsResponse> = {
      success: true,
      message: 'Folder details retrieved successfully',
      data: details,
      timestamp: new Date().toISOString(),
    };

    res.status(200).json(response);
  }),

  createFolder: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.authUser) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    const { name, parentFolderId } = validateCreateFolderRequest(req.body);
    const created = await createUserFolder(req.authUser.id, name, parentFolderId);

    const response: ApiResponse<SerializedFolder> = {
      success: true,
      message: 'Folder created successfully',
      data: created,
      timestamp: new Date().toISOString(),
    };

    res.status(201).json(response);
  }),

  renameFolder: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.authUser) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    const folderId = assertValidUuid(req.params.folderId, 'folderId');
    const { name } = validateRenameFolderRequest(req.body);
    const updated = await renameUserFolder(folderId, req.authUser.id, name);

    const response: ApiResponse<SerializedFolder> = {
      success: true,
      message: 'Folder renamed successfully',
      data: updated,
      timestamp: new Date().toISOString(),
    };

    res.status(200).json(response);
  }),

  moveFolder: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.authUser) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    const folderId = assertValidUuid(req.params.folderId, 'folderId');
    const { parentFolderId } = validateMoveFolderRequest(req.body);
    const moved = await moveUserFolder(folderId, req.authUser.id, parentFolderId);

    const response: ApiResponse<SerializedFolder> = {
      success: true,
      message: 'Folder moved successfully',
      data: moved,
      timestamp: new Date().toISOString(),
    };

    res.status(200).json(response);
  }),

  deleteFolder: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.authUser) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    const folderId = assertValidUuid(req.params.folderId, 'folderId');
    const result = await deleteUserFolderAndObjects(folderId, req.authUser.id, storage);

    const response: ApiResponse<{
      deletedFolderId: string;
      deletedFileCount: number;
      reclaimedBytes: string;
    }> = {
      success: true,
      message: 'Folder deleted successfully',
      data: result,
      timestamp: new Date().toISOString(),
    };

    res.status(200).json(response);
  }),
});

export const folderController = createFolderController();
