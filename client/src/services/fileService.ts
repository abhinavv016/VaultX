import axios from 'axios';
import { apiClient } from '@/services/apiClient';
import type {
  ApiResponse,
  DownloadUrlResponse,
  FileMetadata,
  ListFilesParams,
  PaginatedFilesResponse,
  UploadUrlResponse,
  UserStorageSummary,
} from '@/types/api';

export const MAX_UPLOAD_SIZE_BYTES = 100 * 1024 * 1024; // 100 MiB
const MAX_CLIENT_CHECKSUM_BYTES = 50 * 1024 * 1024; // 50 MiB

export const resolveFileMimeType = (file: File): string => {
  const raw = file.type.trim().toLowerCase();
  return raw.length > 0 ? raw : 'application/octet-stream';
};

export const computeFileSha256 = async (file: File): Promise<string | null> => {
  if (
    file.size > MAX_CLIENT_CHECKSUM_BYTES ||
    typeof window === 'undefined' ||
    !window.crypto?.subtle
  ) {
    return null;
  }

  try {
    const buffer = await file.arrayBuffer();
    const digest = await window.crypto.subtle.digest('SHA-256', buffer);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    return null;
  }
};

export const listFiles = async (params: ListFilesParams = {}): Promise<PaginatedFilesResponse> => {
  const response = await apiClient.get<ApiResponse<PaginatedFilesResponse>>('/files', {
    params: {
      page: params.page ?? 1,
      limit: params.limit ?? 10,
      ...(params.folderId !== undefined ? { folderId: params.folderId ?? 'root' } : {}),
      ...(params.category && params.category !== 'all' ? { category: params.category } : {}),
      ...(params.search ? { search: params.search } : {}),
      sortBy: params.sortBy ?? 'createdAt',
      sortOrder: params.sortOrder ?? 'desc',
    },
  });
  return response.data.data;
};

export const getFileSummary = async (): Promise<UserStorageSummary> => {
  const response = await apiClient.get<ApiResponse<UserStorageSummary>>('/files/summary');
  return response.data.data;
};

export const requestUploadUrl = async (payload: {
  originalName: string;
  size: number;
  mimeType: string;
  folderId?: string | null;
}): Promise<UploadUrlResponse> => {
  const response = await apiClient.post<ApiResponse<UploadUrlResponse>>(
    '/files/upload-url',
    payload,
  );
  return response.data.data;
};

export const uploadToPresignedUrl = async (params: {
  uploadUrl: string;
  file: File;
  contentType: string;
  onProgress: (percent: number) => void;
  signal?: AbortSignal;
}): Promise<void> => {
  await axios.put(params.uploadUrl, params.file, {
    headers: {
      'Content-Type': params.contentType,
    },
    signal: params.signal,
    onUploadProgress: (event) => {
      if (event.total && event.total > 0) {
        const percent = Math.min(100, Math.round((event.loaded * 100) / event.total));
        params.onProgress(percent);
      }
    },
  });
};

export const completeUpload = async (payload: {
  objectKey: string;
  originalName: string;
  folderId?: string | null;
  checksum?: string | null;
}): Promise<FileMetadata> => {
  const response = await apiClient.post<ApiResponse<FileMetadata>>(
    '/files/complete-upload',
    payload,
  );
  return response.data.data;
};

export const getFileMetadata = async (fileId: string): Promise<FileMetadata> => {
  const response = await apiClient.get<ApiResponse<FileMetadata>>(`/files/${fileId}`);
  return response.data.data;
};

export const getDownloadUrl = async (fileId: string): Promise<DownloadUrlResponse> => {
  const response = await apiClient.get<ApiResponse<DownloadUrlResponse>>(
    `/files/${fileId}/download-url`,
  );
  return response.data.data;
};

export const renameFile = async (fileId: string, name: string): Promise<FileMetadata> => {
  const response = await apiClient.patch<ApiResponse<FileMetadata>>(`/files/${fileId}`, { name });
  return response.data.data;
};

export const moveFile = async (fileId: string, folderId: string | null): Promise<FileMetadata> => {
  const response = await apiClient.patch<ApiResponse<FileMetadata>>(`/files/${fileId}/move`, {
    folderId,
  });
  return response.data.data;
};

export const deleteFile = async (fileId: string): Promise<{ deletedFileId: string }> => {
  const response = await apiClient.delete<ApiResponse<{ deletedFileId: string }>>(
    `/files/${fileId}`,
  );
  return response.data.data;
};
