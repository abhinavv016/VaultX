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
  ownerId: string;
  folderId: string | null;
  storageProvider: string;
  createdAt: string;
  updatedAt: string;
}

export interface TigrisObjectMetadata {
  key: string;
  contentLength: number;
  contentType: string;
  eTag: string | null;
  lastModified: Date | null;
  metadata: Record<string, string>;
}
