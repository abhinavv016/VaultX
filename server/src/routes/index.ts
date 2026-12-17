import { Router } from 'express';
import type { TigrisStorageService } from '../services/tigris.service.js';
import type { ClerkProfileFetcher } from '../types/auth.types.js';
import { createAuthRouter } from './auth.routes.js';
import { createFileRouter } from './file.routes.js';
import { createFolderRouter } from './folder.routes.js';
import healthRouter from './health.routes.js';

export interface ApiRouterOptions {
  profileFetcher?: ClerkProfileFetcher;
  requireConfiguredKeys?: boolean;
  storage?: TigrisStorageService;
}

export const createApiRouter = (options: ApiRouterOptions = {}): Router => {
  const apiRouter = Router();

  apiRouter.use('/health', healthRouter);
  apiRouter.use('/auth', createAuthRouter(options.profileFetcher, options.requireConfiguredKeys));
  apiRouter.use(
    '/files',
    createFileRouter({
      storage: options.storage,
      profileFetcher: options.profileFetcher,
      requireConfiguredKeys: options.requireConfiguredKeys,
    }),
  );
  apiRouter.use(
    '/folders',
    createFolderRouter({
      storage: options.storage,
      profileFetcher: options.profileFetcher,
      requireConfiguredKeys: options.requireConfiguredKeys,
    }),
  );

  return apiRouter;
};

export default createApiRouter();
