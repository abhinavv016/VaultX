export interface UploadUrlRequestInput {
  originalName: string;
  size: number;
  mimeType: string;
  folderId: string | null;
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

export interface CompleteUploadRequestInput {
  objectKey: string;
  originalName: string;
  folderId: string | null;
  checksum: string | null;
}

export interface RenameFileRequestInput {
  name: string;
}

export interface MoveFileRequestInput {
  folderId: string | null;
}

export type FileCategory = 'all' | 'images' | 'videos' | 'documents' | 'audio' | 'other';
export type FileSortField = 'createdAt' | 'name' | 'size';
export type SortOrder = 'asc' | 'desc';

export interface ListFilesQueryInput {
  page: number;
  limit: number;
  folderId?: string | null;
  category?: FileCategory;
  search?: string;
  sortBy: FileSortField;
  sortOrder: SortOrder;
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

export interface PaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface DownloadUrlResponse {
  downloadUrl: string;
  fileId: string;
  fileName: string;
  mimeType: string;
  expiresInSeconds: number;
}

export interface SerializedFileMetadata {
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

export interface PaginatedFilesResponse {
  files: SerializedFileMetadata[];
  pagination: PaginationMeta;
}

export interface TigrisObjectMetadata {
  key: string;
  contentLength: number;
  contentType: string;
  eTag: string | null;
  lastModified: Date | null;
  metadata: Record<string, string>;
}
