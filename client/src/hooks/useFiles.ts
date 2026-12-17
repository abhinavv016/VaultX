import { useAuth } from '@clerk/react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { useCallback, useRef, useState } from 'react';
import {
  MAX_UPLOAD_SIZE_BYTES,
  completeUpload,
  computeFileSha256,
  deleteFile,
  getDownloadUrl,
  getFileSummary,
  listFiles,
  moveFile,
  renameFile,
  requestUploadUrl,
  resolveFileMimeType,
  uploadToPresignedUrl,
} from '@/services/fileService';
import type {
  AppNotification,
  FileMetadata,
  ListFilesParams,
  PaginatedFilesResponse,
  UploadQueueItem,
  UserStorageSummary,
} from '@/types/api';

export const FILES_QUERY_KEY = ['files'] as const;
export const FILE_SUMMARY_QUERY_KEY = ['files', 'summary'] as const;

export const useFiles = (params: ListFilesParams) => {
  const { isLoaded, isSignedIn, userId } = useAuth();

  return useQuery<PaginatedFilesResponse, Error>({
    queryKey: [...FILES_QUERY_KEY, userId, params],
    queryFn: () => listFiles(params),
    enabled: Boolean(isLoaded && isSignedIn && userId),
    placeholderData: keepPreviousData,
    retry: 1,
    refetchOnWindowFocus: false,
  });
};

export const useFileSummary = () => {
  const { isLoaded, isSignedIn, userId } = useAuth();

  return useQuery<UserStorageSummary, Error>({
    queryKey: [...FILE_SUMMARY_QUERY_KEY, userId],
    queryFn: getFileSummary,
    enabled: Boolean(isLoaded && isSignedIn && userId),
    retry: 1,
    refetchOnWindowFocus: false,
  });
};

export const useRenameFile = (onNotify?: (notification: Omit<AppNotification, 'id'>) => void) => {
  const queryClient = useQueryClient();

  return useMutation<FileMetadata, Error, { fileId: string; name: string }>({
    mutationFn: ({ fileId, name }) => renameFile(fileId, name),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: FILES_QUERY_KEY });
      onNotify?.({
        type: 'success',
        title: 'File renamed',
        message: `Renamed to "${updated.name}".`,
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

export const useMoveFile = (onNotify?: (notification: Omit<AppNotification, 'id'>) => void) => {
  const queryClient = useQueryClient();

  return useMutation<FileMetadata, Error, { fileId: string; folderId: string | null }>({
    mutationFn: ({ fileId, folderId }) => moveFile(fileId, folderId),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: FILES_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ['folders'] });
      onNotify?.({
        type: 'success',
        title: 'File moved',
        message: `Moved "${updated.name}".`,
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

export const useDeleteFile = (onNotify?: (notification: Omit<AppNotification, 'id'>) => void) => {
  const queryClient = useQueryClient();

  return useMutation<{ deletedFileId: string }, Error, { fileId: string; fileName: string }>({
    mutationFn: ({ fileId }) => deleteFile(fileId),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: FILES_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ['folders'] });
      void queryClient.invalidateQueries({ queryKey: ['auth'] });
      onNotify?.({
        type: 'success',
        title: 'File deleted',
        message: `"${variables.fileName}" was removed from storage.`,
      });
    },
    onError: (err) => {
      onNotify?.({
        type: 'error',
        title: 'Delete failed',
        message: err.message,
      });
    },
  });
};

const triggerAnchorDownload = (url: string, fileName: string): void => {
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.rel = 'noopener noreferrer';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
};

export const useDownloadFile = (onNotify?: (notification: Omit<AppNotification, 'id'>) => void) => {
  return useMutation<void, Error, { fileId: string; fileName: string }>({
    mutationFn: async ({ fileId, fileName }) => {
      // Always request a fresh short-lived presigned GET URL to avoid expired links.
      const result = await getDownloadUrl(fileId);
      triggerAnchorDownload(result.downloadUrl, result.fileName || fileName);
    },
    onSuccess: (_data, variables) => {
      onNotify?.({
        type: 'info',
        title: 'Download started',
        message: `Downloading "${variables.fileName}".`,
      });
    },
    onError: (err) => {
      onNotify?.({
        type: 'error',
        title: 'Download failed',
        message: err.message,
      });
    },
  });
};

interface UseFileUploadsOptions {
  currentFolderId?: string | null;
  storageRemainingBytes?: bigint;
  onNotify?: (notification: Omit<AppNotification, 'id'>) => void;
}

const validateClientFile = (file: File, remainingBytes?: bigint): string | null => {
  if (file.size <= 0) {
    return 'Empty files (0 bytes) cannot be uploaded.';
  }
  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    return `File exceeds the ${Math.round(MAX_UPLOAD_SIZE_BYTES / (1024 * 1024))} MB limit.`;
  }
  if (remainingBytes !== undefined && BigInt(file.size) > remainingBytes) {
    return 'Insufficient storage quota remaining.';
  }
  return null;
};

export const useFileUploads = ({
  currentFolderId = null,
  storageRemainingBytes,
  onNotify,
}: UseFileUploadsOptions) => {
  const [queue, setQueue] = useState<UploadQueueItem[]>([]);
  const abortControllersRef = useRef<Map<string, AbortController>>(new Map());
  const queryClient = useQueryClient();

  const updateItem = useCallback((localId: string, patch: Partial<UploadQueueItem>) => {
    setQueue((prev) =>
      prev.map((item) => (item.localId === localId ? { ...item, ...patch } : item)),
    );
  }, []);

  const uploadSingleItem = useCallback(
    async (item: UploadQueueItem) => {
      const validationError = validateClientFile(item.file, storageRemainingBytes);
      if (validationError) {
        updateItem(item.localId, { status: 'error', errorMessage: validationError });
        onNotify?.({
          type: 'error',
          title: `Upload rejected: ${item.fileName}`,
          message: validationError,
        });
        return;
      }

      const controller = new AbortController();
      abortControllersRef.current.set(item.localId, controller);

      try {
        updateItem(item.localId, { status: 'uploading', progress: 0, errorMessage: undefined });

        const [presigned, checksum] = await Promise.all([
          requestUploadUrl({
            originalName: item.fileName,
            size: item.fileSize,
            mimeType: item.mimeType,
            folderId: currentFolderId,
          }),
          computeFileSha256(item.file),
        ]);

        await uploadToPresignedUrl({
          uploadUrl: presigned.uploadUrl,
          file: item.file,
          contentType: presigned.requiredHeaders['Content-Type'],
          signal: controller.signal,
          onProgress: (percent) => {
            updateItem(item.localId, { progress: percent });
          },
        });

        updateItem(item.localId, { status: 'verifying', progress: 100 });

        await completeUpload({
          objectKey: presigned.objectKey,
          originalName: item.fileName,
          folderId: currentFolderId,
          checksum,
        });

        updateItem(item.localId, { status: 'completed', progress: 100 });
        void queryClient.invalidateQueries({ queryKey: FILES_QUERY_KEY });
        void queryClient.invalidateQueries({ queryKey: ['folders'] });
        void queryClient.invalidateQueries({ queryKey: ['auth'] });

        onNotify?.({
          type: 'success',
          title: 'Upload complete',
          message: `"${item.fileName}" was uploaded and verified.`,
        });
      } catch (error) {
        if (axios.isCancel(error) || (error instanceof Error && error.name === 'CanceledError')) {
          updateItem(item.localId, { status: 'cancelled', errorMessage: 'Upload cancelled' });
          onNotify?.({
            type: 'info',
            title: 'Upload cancelled',
            message: `"${item.fileName}" upload was cancelled.`,
          });
          return;
        }

        const message = error instanceof Error ? error.message : 'Upload failed';
        updateItem(item.localId, { status: 'error', errorMessage: message });
        onNotify?.({
          type: 'error',
          title: `Upload failed: ${item.fileName}`,
          message,
        });
      } finally {
        abortControllersRef.current.delete(item.localId);
      }
    },
    [currentFolderId, onNotify, queryClient, storageRemainingBytes, updateItem],
  );

  const enqueueFiles = useCallback(
    (selectedFiles: FileList | File[]) => {
      const filesArray = Array.from(selectedFiles);
      if (filesArray.length === 0) return;

      const newItems: UploadQueueItem[] = filesArray.map((file) => ({
        localId: `${file.name}-${file.size}-${crypto.randomUUID()}`,
        file,
        fileName: file.name,
        fileSize: file.size,
        mimeType: resolveFileMimeType(file),
        progress: 0,
        status: 'queued',
      }));

      setQueue((prev) => [...newItems, ...prev]);

      for (const item of newItems) {
        void uploadSingleItem(item);
      }
    },
    [uploadSingleItem],
  );

  const cancelUpload = useCallback((localId: string) => {
    const controller = abortControllersRef.current.get(localId);
    controller?.abort();
  }, []);

  const retryUpload = useCallback(
    (localId: string) => {
      const target = queue.find((item) => item.localId === localId);
      if (target) {
        void uploadSingleItem(target);
      }
    },
    [queue, uploadSingleItem],
  );

  const clearFinished = useCallback(() => {
    setQueue((prev) =>
      prev.filter(
        (item) =>
          item.status === 'queued' || item.status === 'uploading' || item.status === 'verifying',
      ),
    );
  }, []);

  return {
    queue,
    enqueueFiles,
    cancelUpload,
    retryUpload,
    clearFinished,
  };
};
