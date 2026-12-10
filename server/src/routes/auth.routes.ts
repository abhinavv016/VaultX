import { Router } from 'express';
import {
  createSyncCurrentUserHandler,
  getCurrentUser,
  syncCurrentUser,
} from '../controllers/auth.controller.js';
import { createRequireAuthMiddleware, requireAuthUser } from '../middlewares/auth.middleware.js';
import type { ClerkProfileFetcher } from '../types/auth.types.js';

export const createAuthRouter = (
  profileFetcher?: ClerkProfileFetcher,
  requireConfiguredKeys = true,
): Router => {
  const authRouter = Router();
  const authMiddleware =
    profileFetcher || !requireConfiguredKeys
      ? createRequireAuthMiddleware({ profileFetcher, requireConfiguredKeys })
      : requireAuthUser;
  const syncHandler = profileFetcher
    ? createSyncCurrentUserHandler(profileFetcher)
    : syncCurrentUser;

  authRouter.get('/me', authMiddleware, getCurrentUser);
  authRouter.post('/sync', authMiddleware, syncHandler);

  return authRouter;
};

export default createAuthRouter();
