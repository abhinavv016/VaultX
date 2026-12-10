import type { Request, Response } from 'express';
import { refreshSyncedUser, serializeUserProfile } from '../services/auth.service.js';
import type { ApiResponse } from '../types/api.types.js';
import type { ClerkProfileFetcher, SerializedUserProfile } from '../types/auth.types.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { assertAllowedBodyKeys } from '../validators/common.validator.js';

export const getCurrentUser = (req: Request, res: Response): void => {
  if (!req.authUser) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }

  const response: ApiResponse<SerializedUserProfile> = {
    success: true,
    message: 'Authenticated user retrieved successfully',
    data: serializeUserProfile(req.authUser),
    timestamp: new Date().toISOString(),
  };

  res.status(200).json(response);
};

export const createSyncCurrentUserHandler = (profileFetcher?: ClerkProfileFetcher) =>
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.authUser) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    // Reject arbitrary/spoofed fields such as userId/clerkId sent in the body.
    assertAllowedBodyKeys(req.body, []);

    const syncedUser = await refreshSyncedUser(req.authUser.clerkId, profileFetcher);
    req.authUser = syncedUser;

    const response: ApiResponse<SerializedUserProfile> = {
      success: true,
      message: 'User profile synchronized with Clerk',
      data: serializeUserProfile(syncedUser),
      timestamp: new Date().toISOString(),
    };

    res.status(200).json(response);
  });

export const syncCurrentUser = createSyncCurrentUserHandler();
