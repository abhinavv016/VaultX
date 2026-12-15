export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  timestamp: string;
}

export interface HealthStatus {
  status: 'ok';
  service: string;
  version: string;
  environment: string;
  uptimeSeconds: number;
  memoryUsageMb: number;
  nodeVersion: string;
  timestamp: string;
}

export interface ApiErrorPayload {
  success: false;
  message: string;
  code: string;
  timestamp?: string;
}

export interface UserProfile {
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

export interface FileMetadata {
  id: string;
  name: string;
  originalName: string;
  objectKey: string;
  bucket: string;
  mimeType: string;
  size: string;
  checksum: string | null;
  ownerId: string;
  folderId: string | null;
  storageProvider: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface PaginatedFilesResponse {
  files: FileMetadata[];
  pagination: PaginationMeta;
}

export interface UploadUrlResponse {
  uploadUrl: string;
  objectKey: string;
  expiresInSeconds: number;
  requiredHeaders: {
    'Content-Type': string;
    'Content-Length': string;
  };
}

export interface DownloadUrlResponse {
  downloadUrl: string;
  fileId: string;
  fileName: string;
  mimeType: string;
  expiresInSeconds: number;
}

export type FileSortField = 'createdAt' | 'name' | 'size';
export type SortOrder = 'asc' | 'desc';

export interface ListFilesParams {
  page?: number;
  limit?: number;
  folderId?: string | null;
  search?: string;
  sortBy?: FileSortField;
  sortOrder?: SortOrder;
}

export type UploadItemStatus =
  'queued' | 'uploading' | 'verifying' | 'completed' | 'error' | 'cancelled';

export interface UploadQueueItem {
  localId: string;
  file: File;
  fileName: string;
  fileSize: number;
  mimeType: string;
  progress: number;
  status: UploadItemStatus;
  errorMessage?: string;
}

export interface AppNotification {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  message: string;
}
