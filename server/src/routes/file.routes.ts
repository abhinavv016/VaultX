import { Router } from 'express';
import { createFileController } from '../controllers/file.controller.js';
import { createRequireAuthMiddleware, requireAuthUser } from '../middlewares/auth.middleware.js';
import { requireResourceAccess } from '../middlewares/authorize.middleware.js';
import type { TigrisStorageService } from '../services/tigris.service.js';
import type { ClerkProfileFetcher } from '../types/auth.types.js';

export interface CreateFileRouterOptions {
  storage?: TigrisStorageService;
  profileFetcher?: ClerkProfileFetcher;
  requireConfiguredKeys?: boolean;
}

export const createFileRouter = (options: CreateFileRouterOptions = {}): Router => {
  const fileRouter = Router();
  const controller = createFileController(options.storage);
  const authMiddleware =
    options.profileFetcher || options.requireConfiguredKeys === false
      ? createRequireAuthMiddleware({
          profileFetcher: options.profileFetcher,
          requireConfiguredKeys: options.requireConfiguredKeys ?? true,
        })
      : requireAuthUser;

  fileRouter.post('/upload-url', authMiddleware, controller.getUploadUrl);
  fileRouter.post('/complete-upload', authMiddleware, controller.completeUpload);

  fileRouter.get(
    '/:fileId/download-url',
    authMiddleware,
    requireResourceAccess('file', 'VIEWER', 'fileId'),
    controller.getDownloadUrl,
  );
  fileRouter.get(
    '/:fileId/metadata',
    authMiddleware,
    requireResourceAccess('file', 'VIEWER', 'fileId'),
    controller.getMetadata,
  );
  fileRouter.delete(
    '/:fileId',
    authMiddleware,
    requireResourceAccess('file', 'OWNER', 'fileId'),
    controller.deleteFile,
  );

  return fileRouter;
};

export default createFileRouter();
