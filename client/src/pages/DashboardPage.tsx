import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { DriveSidebar, type WorkspaceSection } from '@/components/DriveSidebar';
import { DriveTopBar } from '@/components/DriveTopBar';
import { FileDetailsDrawer } from '@/components/FileDetailsDrawer';
import { FileUploader } from '@/components/FileUploader';
import { MoveItemModal } from '@/components/MoveItemModal';
import { NotificationStack } from '@/components/NotificationStack';
import { PromptModal } from '@/components/PromptModal';
import { WorkspaceExplorer } from '@/components/WorkspaceExplorer';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import {
  useDeleteFile,
  useDownloadFile,
  useFileSummary,
  useFileUploads,
  useFiles,
  useMoveFile,
  useRenameFile,
} from '@/hooks/useFiles';
import {
  useCreateFolder,
  useDeleteFolder,
  useFolderDetails,
  useFolders,
  useMoveFolder,
  useRenameFolder,
} from '@/hooks/useFolders';
import type {
  AppNotification,
  FileCategory,
  FileMetadata,
  FileSortField,
  FolderMetadata,
  SortOrder,
  ViewMode,
} from '@/types/api';

type PromptState =
  | { kind: 'create-folder' }
  | { kind: 'rename-folder'; folder: FolderMetadata }
  | { kind: 'rename-file'; file: FileMetadata }
  | null;

type MoveState =
  { kind: 'file'; file: FileMetadata } | { kind: 'folder'; folder: FolderMetadata } | null;

type DeleteState =
  { kind: 'file'; file: FileMetadata } | { kind: 'folder'; folder: FolderMetadata } | null;

export const DashboardPage = () => {
  const { data: dbUser } = useCurrentUser();
  const { data: summary } = useFileSummary();

  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const [section, setSection] = useState<WorkspaceSection>('drive');
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [showUploader, setShowUploader] = useState(true);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [sortBy, setSortBy] = useState<FileSortField>('createdAt');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [page, setPage] = useState(1);

  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [promptModal, setPromptModal] = useState<PromptState>(null);
  const [moveModal, setMoveModal] = useState<MoveState>(null);
  const [deleteModal, setDeleteModal] = useState<DeleteState>(null);
  const [selectedFile, setSelectedFile] = useState<FileMetadata | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const dismissNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback((payload: Omit<AppNotification, 'id'>) => {
    const id = crypto.randomUUID();
    setNotifications((prev) => [{ ...payload, id }, ...prev].slice(0, 4));
    window.setTimeout(() => {
      setNotifications((prev) => prev.filter((item) => item.id !== id));
    }, 5000);
  }, []);

  const storageRemainingBytes = dbUser
    ? BigInt(dbUser.storageLimit) - BigInt(dbUser.storageUsed)
    : undefined;

  const activeCategory: FileCategory =
    section === 'drive' || section === 'all-files' ? 'all' : section;

  const effectiveUploadFolderId = section === 'drive' ? currentFolderId : null;

  const { queue, enqueueFiles, cancelUpload, retryUpload, clearFinished } = useFileUploads({
    currentFolderId: effectiveUploadFolderId,
    storageRemainingBytes,
    onNotify: notify,
  });

  const foldersQuery = useFolders({
    parentFolderId: section === 'drive' ? currentFolderId : 'all',
    search: section === 'drive' && debouncedSearch ? debouncedSearch : undefined,
  });

  const allFoldersQuery = useFolders({ parentFolderId: 'all' });
  const folderDetailsQuery = useFolderDetails(section === 'drive' ? currentFolderId : null);

  const filesQuery = useFiles({
    page,
    limit: 16,
    folderId: section === 'drive' ? currentFolderId : undefined,
    category: activeCategory,
    search: debouncedSearch || undefined,
    sortBy,
    sortOrder,
  });

  const createFolderMutation = useCreateFolder(notify);
  const renameFolderMutation = useRenameFolder(notify);
  const moveFolderMutation = useMoveFolder(notify);
  const deleteFolderMutation = useDeleteFolder(notify);

  const renameFileMutation = useRenameFile(notify);
  const moveFileMutation = useMoveFile(notify);
  const deleteFileMutation = useDeleteFile(notify);
  const downloadFileMutation = useDownloadFile(notify);

  const openFilePicker = () => {
    uploadInputRef.current?.click();
  };

  const handleFileInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files.length > 0) {
      setShowUploader(true);
      enqueueFiles(event.target.files);
      event.target.value = '';
    }
  };

  const handleSelectSection = (nextSection: WorkspaceSection) => {
    setSection(nextSection);
    setPage(1);
    if (nextSection !== 'drive') {
      setCurrentFolderId(null);
    }
  };

  const handleOpenFolder = (folderId: string | null) => {
    setSection('drive');
    setCurrentFolderId(folderId);
    setPage(1);
  };

  const handlePromptSubmit = async (value: string) => {
    if (!promptModal) return;
    try {
      if (promptModal.kind === 'create-folder') {
        await createFolderMutation.mutateAsync({
          name: value,
          parentFolderId: effectiveUploadFolderId,
        });
      } else if (promptModal.kind === 'rename-folder') {
        await renameFolderMutation.mutateAsync({
          folderId: promptModal.folder.id,
          name: value,
        });
      } else if (promptModal.kind === 'rename-file') {
        const updated = await renameFileMutation.mutateAsync({
          fileId: promptModal.file.id,
          name: value,
        });
        if (selectedFile?.id === updated.id) {
          setSelectedFile(updated);
        }
      }
      setPromptModal(null);
    } catch {
      // Error toast is handled by mutation onError.
    }
  };

  const handleMoveSubmit = async (targetFolderId: string | null) => {
    if (!moveModal) return;
    try {
      if (moveModal.kind === 'file') {
        const updated = await moveFileMutation.mutateAsync({
          fileId: moveModal.file.id,
          folderId: targetFolderId,
        });
        if (selectedFile?.id === updated.id) {
          setSelectedFile(updated);
        }
      } else {
        await moveFolderMutation.mutateAsync({
          folderId: moveModal.folder.id,
          parentFolderId: targetFolderId,
        });
      }
      setMoveModal(null);
    } catch {
      // Error toast is handled by mutation onError.
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteModal) return;
    try {
      if (deleteModal.kind === 'file') {
        await deleteFileMutation.mutateAsync({
          fileId: deleteModal.file.id,
          fileName: deleteModal.file.name,
        });
        if (selectedFile?.id === deleteModal.file.id) {
          setSelectedFile(null);
        }
      } else {
        await deleteFolderMutation.mutateAsync({
          folderId: deleteModal.folder.id,
          folderName: deleteModal.folder.name,
        });
        if (currentFolderId === deleteModal.folder.id) {
          setCurrentFolderId(deleteModal.folder.parentFolderId);
        }
      }
      setDeleteModal(null);
    } catch {
      // Error toast is handled by mutation onError.
    }
  };

  const breadcrumbs = folderDetailsQuery.data?.breadcrumbs ?? [];
  const currentFolderName =
    breadcrumbs.length > 0 ? breadcrumbs[breadcrumbs.length - 1]?.name : 'My Drive';

  const isLoadingWorkspace =
    filesQuery.isLoading || (section === 'drive' && foldersQuery.isLoading);

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100">
      <input
        ref={uploadInputRef}
        type="file"
        multiple
        onChange={handleFileInputChange}
        className="hidden"
        aria-label="Select files to upload"
      />

      <DriveSidebar
        activeSection={section}
        isOpenMobile={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
        onSelectSection={handleSelectSection}
        onNewFolder={() => setPromptModal({ kind: 'create-folder' })}
        onUploadClick={openFilePicker}
        dbUser={dbUser}
        summary={summary}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <DriveTopBar
          search={searchInput}
          onSearchChange={setSearchInput}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
          onToggleUploader={() => setShowUploader((prev) => !prev)}
          showUploader={showUploader}
        />

        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6">
          <NotificationStack notifications={notifications} onDismiss={dismissNotification} />

          {showUploader && (
            <FileUploader
              queue={queue}
              destinationLabel={currentFolderName}
              onSelectFiles={enqueueFiles}
              onOpenFilePicker={openFilePicker}
              onCancelUpload={cancelUpload}
              onRetryUpload={retryUpload}
              onClearFinished={clearFinished}
            />
          )}

          <WorkspaceExplorer
            section={section}
            viewMode={viewMode}
            folders={foldersQuery.data ?? []}
            files={filesQuery.data?.files ?? []}
            breadcrumbs={breadcrumbs}
            currentFolderId={currentFolderId}
            pagination={filesQuery.data?.pagination}
            summary={summary}
            dbUser={dbUser}
            isLoading={isLoadingWorkspace}
            isFetching={filesQuery.isFetching || foldersQuery.isFetching}
            sortBy={sortBy}
            sortOrder={sortOrder}
            search={debouncedSearch}
            downloadingFileId={
              downloadFileMutation.isPending ? downloadFileMutation.variables?.fileId : undefined
            }
            onSelectSection={handleSelectSection}
            onOpenFolder={handleOpenFolder}
            onNewFolder={() => setPromptModal({ kind: 'create-folder' })}
            onClearSearch={() => {
              setSearchInput('');
              setDebouncedSearch('');
              setPage(1);
            }}
            onRenameFolder={(folder) => setPromptModal({ kind: 'rename-folder', folder })}
            onMoveFolder={(folder) => setMoveModal({ kind: 'folder', folder })}
            onDeleteFolder={(folder) => setDeleteModal({ kind: 'folder', folder })}
            onSelectFileDetails={setSelectedFile}
            onDownloadFile={(file) =>
              downloadFileMutation.mutate({ fileId: file.id, fileName: file.name })
            }
            onRenameFile={(file) => setPromptModal({ kind: 'rename-file', file })}
            onMoveFile={(file) => setMoveModal({ kind: 'file', file })}
            onDeleteFile={(file) => setDeleteModal({ kind: 'file', file })}
            onSortByChange={(field) => {
              setSortBy(field);
              setPage(1);
            }}
            onToggleSortOrder={() => {
              setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'));
              setPage(1);
            }}
            onPageChange={setPage}
            onRefresh={() => {
              void filesQuery.refetch();
              void foldersQuery.refetch();
            }}
          />
        </main>
      </div>

      <FileDetailsDrawer
        file={selectedFile}
        folders={allFoldersQuery.data ?? []}
        onClose={() => setSelectedFile(null)}
        onDownload={(file) => downloadFileMutation.mutate({ fileId: file.id, fileName: file.name })}
        onRename={(file) => setPromptModal({ kind: 'rename-file', file })}
        onMove={(file) => setMoveModal({ kind: 'file', file })}
        onDelete={(file) => setDeleteModal({ kind: 'file', file })}
        isDownloading={
          downloadFileMutation.isPending &&
          downloadFileMutation.variables?.fileId === selectedFile?.id
        }
      />

      <PromptModal
        isOpen={promptModal !== null}
        title={
          promptModal?.kind === 'create-folder'
            ? 'Create New Folder'
            : promptModal?.kind === 'rename-folder'
              ? 'Rename Folder'
              : 'Rename File'
        }
        label={promptModal?.kind === 'rename-file' ? 'File Name' : 'Folder Name'}
        placeholder={promptModal?.kind === 'create-folder' ? 'e.g. Engineering Specs' : undefined}
        initialValue={
          promptModal?.kind === 'rename-folder'
            ? promptModal.folder.name
            : promptModal?.kind === 'rename-file'
              ? promptModal.file.name
              : ''
        }
        submitLabel={promptModal?.kind === 'create-folder' ? 'Create Folder' : 'Save Name'}
        isLoading={
          createFolderMutation.isPending ||
          renameFolderMutation.isPending ||
          renameFileMutation.isPending
        }
        onSubmit={handlePromptSubmit}
        onCancel={() => setPromptModal(null)}
      />

      <MoveItemModal
        isOpen={moveModal !== null}
        itemName={
          moveModal?.kind === 'file'
            ? moveModal.file.name
            : moveModal?.kind === 'folder'
              ? moveModal.folder.name
              : ''
        }
        currentFolderId={
          moveModal?.kind === 'file'
            ? moveModal.file.folderId
            : moveModal?.kind === 'folder'
              ? moveModal.folder.parentFolderId
              : null
        }
        excludeFolderId={moveModal?.kind === 'folder' ? moveModal.folder.id : undefined}
        folders={allFoldersQuery.data ?? []}
        isLoading={moveFileMutation.isPending || moveFolderMutation.isPending}
        onMove={handleMoveSubmit}
        onCancel={() => setMoveModal(null)}
      />

      <ConfirmDialog
        isOpen={deleteModal !== null}
        title={deleteModal?.kind === 'folder' ? 'Delete Folder?' : 'Delete File?'}
        description={
          deleteModal?.kind === 'folder'
            ? `Are you sure you want to permanently delete "${deleteModal.folder.name}"? All nested subfolders and files inside it will also be removed from Tigris storage.`
            : deleteModal?.kind === 'file'
              ? `Are you sure you want to permanently delete "${deleteModal.file.name}" from Tigris storage and PostgreSQL?`
              : ''
        }
        confirmLabel={deleteModal?.kind === 'folder' ? 'Delete Folder' : 'Delete File'}
        isLoading={deleteFileMutation.isPending || deleteFolderMutation.isPending}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteModal(null)}
      />
    </div>
  );
};
