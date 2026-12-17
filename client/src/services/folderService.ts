import { apiClient } from '@/services/apiClient';
import type { ApiResponse, FolderDetailsResponse, FolderMetadata } from '@/types/api';

export interface ListFoldersParams {
  parentFolderId?: string | null | 'all';
  search?: string;
}

export const listFolders = async (params: ListFoldersParams = {}): Promise<FolderMetadata[]> => {
  const response = await apiClient.get<ApiResponse<FolderMetadata[]>>('/folders', {
    params: {
      ...(params.parentFolderId !== undefined
        ? {
            parentFolderId: params.parentFolderId === null ? 'root' : params.parentFolderId,
          }
        : {}),
      ...(params.search ? { search: params.search } : {}),
    },
  });
  return response.data.data;
};

export const getFolderDetails = async (folderId: string): Promise<FolderDetailsResponse> => {
  const response = await apiClient.get<ApiResponse<FolderDetailsResponse>>(`/folders/${folderId}`);
  return response.data.data;
};

export const createFolder = async (payload: {
  name: string;
  parentFolderId?: string | null;
}): Promise<FolderMetadata> => {
  const response = await apiClient.post<ApiResponse<FolderMetadata>>('/folders', payload);
  return response.data.data;
};

export const renameFolder = async (folderId: string, name: string): Promise<FolderMetadata> => {
  const response = await apiClient.patch<ApiResponse<FolderMetadata>>(`/folders/${folderId}`, {
    name,
  });
  return response.data.data;
};

export const moveFolder = async (
  folderId: string,
  parentFolderId: string | null,
): Promise<FolderMetadata> => {
  const response = await apiClient.patch<ApiResponse<FolderMetadata>>(`/folders/${folderId}/move`, {
    parentFolderId,
  });
  return response.data.data;
};

export const deleteFolder = async (
  folderId: string,
): Promise<{ deletedFolderId: string; deletedFileCount: number; reclaimedBytes: string }> => {
  const response = await apiClient.delete<
    ApiResponse<{ deletedFolderId: string; deletedFileCount: number; reclaimedBytes: string }>
  >(`/folders/${folderId}`);
  return response.data.data;
};
