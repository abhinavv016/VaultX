import { getAuth } from '@clerk/express';
import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { ensureUserSynced } from '../services/auth.service.js';
import type { ClerkProfileFetcher } from '../types/auth.types.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export interface AuthMiddlewareOptions {
  profileFetcher?: ClerkProfileFetcher;
  requireConfiguredKeys?: boolean;
}

/**
 * Reusable authentication middleware.
 * Always derives identity from Clerk's validated token context (`getAuth(req)`),
 * never from client-supplied user IDs, and ensures the user exists in PostgreSQL.
 */
export const createRequireAuthMiddleware = (options: AuthMiddlewareOptions = {}) => {
  const checkKeys = options.requireConfiguredKeys ?? true;

  return asyncHandler(async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    if (checkKeys && !env.clerkSecretKey && !env.clerkJwtKey) {
      throw new AppError(
        'Server Clerk authentication is not configured: set CLERK_SECRET_KEY in server/.env',
        503,
        'AUTH_CONFIG_MISSING',
      );
    }

    const auth = getAuth(req);

    if (!auth?.userId) {
      throw new AppError(
        'Authentication required. Missing, invalid, or expired session token.',
        401,
        'UNAUTHORIZED',
      );
    }

    const syncedUser = await ensureUserSynced(auth.userId, options.profileFetcher);
    req.authUser = syncedUser;
    next();
  });
};

export const requireAuthUser = createRequireAuthMiddleware();
