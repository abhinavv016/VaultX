export interface AuthenticatedUser {
  id: string;
  clerkId: string;
  email: string;
  name: string | null;
  profileImage: string | null;
  storageUsed: bigint;
  storageLimit: bigint;
  createdAt: Date;
  updatedAt: Date;
}

export interface SerializedUserProfile {
  id: string;
  clerkId: string;
  email: string;
  name: string | null;
  profileImage: string | null;
  storageUsed: string;
  storageLimit: string;
  storageUsedPercent: number;
  createdAt: string;
  updatedAt: string;
}

export interface ClerkUserProfile {
  clerkId: string;
  email: string;
  name: string | null;
  profileImage: string | null;
}

export type ClerkProfileFetcher = (clerkId: string) => Promise<ClerkUserProfile>;
