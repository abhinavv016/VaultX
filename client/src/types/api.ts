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

export type FileCategory = 'all' | 'images' | 'videos' | 'documents' | 'audio' | 'other';
export type FileSortField = 'createdAt' | 'name' | 'size';
export type SortOrder = 'asc' | 'desc';
export type ViewMode = 'grid' | 'list';

export interface ListFilesParams {
  page?: number;
  limit?: number;
  folderId?: string | null;
  category?: FileCategory;
  search?: string;
  sortBy?: FileSortField;
  sortOrder?: SortOrder;
}

export interface CategoryStats {
  count: number;
  totalBytes: string;
}

export interface UserStorageSummary {
  totalFiles: number;
  totalFolders: number;
  categories: {
    images: CategoryStats;
    videos: CategoryStats;
    documents: CategoryStats;
    audio: CategoryStats;
    other: CategoryStats;
  };
}

export interface FolderBreadcrumb {
  id: string;
  name: string;
}

export interface FolderMetadata {
  id: string;
  name: string;
  ownerId: string;
  parentFolderId: string | null;
  subfolderCount: number;
  fileCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface FolderDetailsResponse {
  folder: FolderMetadata;
  breadcrumbs: FolderBreadcrumb[];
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
