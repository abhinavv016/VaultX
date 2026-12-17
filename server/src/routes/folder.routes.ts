import { Router } from 'express';
import { createFolderController } from '../controllers/folder.controller.js';
import { createRequireAuthMiddleware, requireAuthUser } from '../middlewares/auth.middleware.js';
import { requireResourceAccess } from '../middlewares/authorize.middleware.js';
import type { TigrisStorageService } from '../services/tigris.service.js';
import type { ClerkProfileFetcher } from '../types/auth.types.js';

export interface CreateFolderRouterOptions {
  storage?: TigrisStorageService;
  profileFetcher?: ClerkProfileFetcher;
  requireConfiguredKeys?: boolean;
}

export const createFolderRouter = (options: CreateFolderRouterOptions = {}): Router => {
  const folderRouter = Router();
  const controller = createFolderController(options.storage);
  const authMiddleware =
    options.profileFetcher || options.requireConfiguredKeys === false
      ? createRequireAuthMiddleware({
          profileFetcher: options.profileFetcher,
          requireConfiguredKeys: options.requireConfiguredKeys ?? true,
        })
      : requireAuthUser;

  folderRouter.get('/', authMiddleware, controller.listFolders);
  folderRouter.post('/', authMiddleware, controller.createFolder);

  folderRouter.get(
    '/:folderId',
    authMiddleware,
    requireResourceAccess('folder', 'VIEWER', 'folderId'),
    controller.getFolder,
  );
  folderRouter.patch(
    '/:folderId',
    authMiddleware,
    requireResourceAccess('folder', 'OWNER', 'folderId'),
    controller.renameFolder,
  );
  folderRouter.patch(
    '/:folderId/rename',
    authMiddleware,
    requireResourceAccess('folder', 'OWNER', 'folderId'),
    controller.renameFolder,
  );
  folderRouter.patch(
    '/:folderId/move',
    authMiddleware,
    requireResourceAccess('folder', 'OWNER', 'folderId'),
    controller.moveFolder,
  );
  folderRouter.delete(
    '/:folderId',
    authMiddleware,
    requireResourceAccess('folder', 'OWNER', 'folderId'),
    controller.deleteFolder,
  );

  return folderRouter;
};

export default createFolderRouter();
