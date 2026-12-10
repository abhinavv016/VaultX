import { clerkClient } from '@clerk/express';
import type { User } from '@prisma/client';
import { prisma, withDbRetry } from '../config/database.js';
import { env } from '../config/env.js';
import { upsertUser } from './storageDatabase.service.js';
import type {
  AuthenticatedUser,
  ClerkProfileFetcher,
  ClerkUserProfile,
  SerializedUserProfile,
} from '../types/auth.types.js';
import { AppError } from '../utils/AppError.js';

export const fetchClerkUserProfile: ClerkProfileFetcher = async (
  clerkId: string,
): Promise<ClerkUserProfile> => {
  if (!env.clerkSecretKey) {
    throw new AppError(
      'Server authentication secret key is not configured',
      503,
      'AUTH_CONFIG_MISSING',
    );
  }

  const clerkUser = await clerkClient.users.getUser(clerkId);
  const primaryEmail =
    clerkUser.emailAddresses.find((addr) => addr.id === clerkUser.primaryEmailAddressId)
      ?.emailAddress ?? clerkUser.emailAddresses[0]?.emailAddress;

  if (!primaryEmail) {
    throw new AppError('Authenticated Clerk account has no email address', 400, 'EMAIL_REQUIRED');
  }

  const fullName = [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ').trim();

  return {
    clerkId: clerkUser.id,
    email: primaryEmail,
    name: fullName.length > 0 ? fullName : (clerkUser.username ?? null),
    profileImage: clerkUser.imageUrl ?? null,
  };
};

export const ensureUserSynced = async (
  clerkId: string,
  profileFetcher: ClerkProfileFetcher = fetchClerkUserProfile,
): Promise<AuthenticatedUser> => {
  const existingUser = await withDbRetry(() =>
    prisma.user.findUnique({
      where: { clerkId },
    }),
  );

  if (existingUser) {
    return existingUser;
  }

  const profile = await profileFetcher(clerkId);
  return withDbRetry(() =>
    upsertUser({
      clerkId: profile.clerkId,
      email: profile.email,
      name: profile.name,
      profileImage: profile.profileImage,
    }),
  );
};

export const refreshSyncedUser = async (
  clerkId: string,
  profileFetcher: ClerkProfileFetcher = fetchClerkUserProfile,
): Promise<AuthenticatedUser> => {
  const profile = await profileFetcher(clerkId);
  return withDbRetry(() =>
    upsertUser({
      clerkId: profile.clerkId,
      email: profile.email,
      name: profile.name,
      profileImage: profile.profileImage,
    }),
  );
};

export const serializeUserProfile = (user: User | AuthenticatedUser): SerializedUserProfile => {
  const limit = user.storageLimit > 0n ? user.storageLimit : 1n;
  const percent = Number((user.storageUsed * 10000n) / limit) / 100;

  return {
    id: user.id,
    clerkId: user.clerkId,
    email: user.email,
    name: user.name,
    profileImage: user.profileImage,
    storageUsed: user.storageUsed.toString(),
    storageLimit: user.storageLimit.toString(),
    storageUsedPercent: Math.min(100, Math.round(percent * 100) / 100),
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
};
