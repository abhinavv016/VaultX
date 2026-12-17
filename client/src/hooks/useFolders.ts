import { useAuth } from '@clerk/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FILES_QUERY_KEY } from '@/hooks/useFiles';
import {
  createFolder,
  deleteFolder,
  getFolderDetails,
  listFolders,
  moveFolder,
  renameFolder,
  type ListFoldersParams,
} from '@/services/folderService';
import type { AppNotification, FolderDetailsResponse, FolderMetadata } from '@/types/api';

export const FOLDERS_QUERY_KEY = ['folders'] as const;

export const useFolders = (params: ListFoldersParams = {}) => {
  const { isLoaded, isSignedIn, userId } = useAuth();

  return useQuery<FolderMetadata[], Error>({
    queryKey: [...FOLDERS_QUERY_KEY, userId, params],
    queryFn: () => listFolders(params),
    enabled: Boolean(isLoaded && isSignedIn && userId),
    retry: 1,
    refetchOnWindowFocus: false,
  });
};

export const useFolderDetails = (folderId: string | null) => {
  const { isLoaded, isSignedIn, userId } = useAuth();

  return useQuery<FolderDetailsResponse, Error>({
    queryKey: [...FOLDERS_QUERY_KEY, 'details', userId, folderId],
    queryFn: () => getFolderDetails(folderId!),
    enabled: Boolean(isLoaded && isSignedIn && userId && folderId),
    retry: 1,
    refetchOnWindowFocus: false,
  });
};

export const useCreateFolder = (onNotify?: (notification: Omit<AppNotification, 'id'>) => void) => {
  const queryClient = useQueryClient();

  return useMutation<FolderMetadata, Error, { name: string; parentFolderId?: string | null }>({
    mutationFn: createFolder,
    onSuccess: (folder) => {
      void queryClient.invalidateQueries({ queryKey: FOLDERS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: FILES_QUERY_KEY });
      onNotify?.({
        type: 'success',
        title: 'Folder created',
        message: `Created folder "${folder.name}".`,
      });
    },
    onError: (err) => {
      onNotify?.({
        type: 'error',
        title: 'Folder creation failed',
        message: err.message,
      });
    },
  });
};

export const useRenameFolder = (onNotify?: (notification: Omit<AppNotification, 'id'>) => void) => {
  const queryClient = useQueryClient();

  return useMutation<FolderMetadata, Error, { folderId: string; name: string }>({
    mutationFn: ({ folderId, name }) => renameFolder(folderId, name),
    onSuccess: (folder) => {
      void queryClient.invalidateQueries({ queryKey: FOLDERS_QUERY_KEY });
      onNotify?.({
        type: 'success',
        title: 'Folder renamed',
        message: `Renamed folder to "${folder.name}".`,
      });
    },
    onError: (err) => {
      onNotify?.({
        type: 'error',
        title: 'Rename failed',
        message: err.message,
      });
    },
  });
};

export const useMoveFolder = (onNotify?: (notification: Omit<AppNotification, 'id'>) => void) => {
  const queryClient = useQueryClient();

  return useMutation<FolderMetadata, Error, { folderId: string; parentFolderId: string | null }>({
    mutationFn: ({ folderId, parentFolderId }) => moveFolder(folderId, parentFolderId),
    onSuccess: (folder) => {
      void queryClient.invalidateQueries({ queryKey: FOLDERS_QUERY_KEY });
      onNotify?.({
        type: 'success',
        title: 'Folder moved',
        message: `Moved folder "${folder.name}".`,
      });
    },
    onError: (err) => {
      onNotify?.({
        type: 'error',
        title: 'Move failed',
        message: err.message,
      });
    },
  });
};

export const useDeleteFolder = (onNotify?: (notification: Omit<AppNotification, 'id'>) => void) => {
  const queryClient = useQueryClient();

  return useMutation<
    { deletedFolderId: string; deletedFileCount: number; reclaimedBytes: string },
    Error,
    { folderId: string; folderName: string }
  >({
    mutationFn: ({ folderId }) => deleteFolder(folderId),
    onSuccess: (result, variables) => {
      void queryClient.invalidateQueries({ queryKey: FOLDERS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: FILES_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ['auth'] });
      onNotify?.({
        type: 'success',
        title: 'Folder deleted',
        message: `Deleted "${variables.folderName}" (${result.deletedFileCount} file(s) removed).`,
      });
    },
    onError: (err) => {
      onNotify?.({
        type: 'error',
        title: 'Delete folder failed',
        message: err.message,
      });
    },
  });
};
