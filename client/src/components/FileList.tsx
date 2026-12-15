import { useState, type FormEvent } from 'react';
import type { FileMetadata, FileSortField, PaginationMeta, SortOrder } from '@/types/api';
import { formatBytes, formatTimestamp } from '@/utils/formatters';

interface FileListProps {
  files: FileMetadata[];
  pagination?: PaginationMeta;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  errorMessage?: string;
  search: string;
  sortBy: FileSortField;
  sortOrder: SortOrder;
  onSearchChange: (value: string) => void;
  onSortByChange: (field: FileSortField) => void;
  onToggleSortOrder: () => void;
  onPageChange: (page: number) => void;
  onRefresh: () => void;
  onDownload: (file: FileMetadata) => void;
  onRename: (fileId: string, newName: string) => Promise<unknown>;
  onDelete: (file: FileMetadata) => void;
  downloadingFileId?: string;
  deletingFileId?: string;
  isRenaming?: boolean;
}

export const FileList = ({
  files,
  pagination,
  isLoading,
  isFetching,
  isError,
  errorMessage,
  search,
  sortBy,
  sortOrder,
  onSearchChange,
  onSortByChange,
  onToggleSortOrder,
  onPageChange,
  onRefresh,
  onDownload,
  onRename,
  onDelete,
  downloadingFileId,
  deletingFileId,
  isRenaming = false,
}: FileListProps) => {
  const [editingFileId, setEditingFileId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const startRename = (file: FileMetadata) => {
    setEditingFileId(file.id);
    setDraftName(file.name);
    setConfirmDeleteId(null);
  };

  const cancelRename = () => {
    setEditingFileId(null);
    setDraftName('');
  };

  const submitRename = async (event: FormEvent, fileId: string) => {
    event.preventDefault();
    const trimmed = draftName.trim();
    if (!trimmed) return;
    try {
      await onRename(fileId, trimmed);
      setEditingFileId(null);
      setDraftName('');
    } catch {
      // Notification handled by mutation hook.
    }
  };

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-white">Your Files</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            {pagination ? `${pagination.totalItems} file(s) stored in Tigris` : 'Loading files...'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search files..."
            aria-label="Search files"
            className="w-48 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
          />

          <select
            value={sortBy}
            onChange={(e) => onSortByChange(e.target.value as FileSortField)}
            aria-label="Sort files by"
            className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm text-slate-200 focus:border-sky-500 focus:outline-none"
          >
            <option value="createdAt">Upload Date</option>
            <option value="name">Name</option>
            <option value="size">Size</option>
          </select>

          <button
            type="button"
            onClick={onToggleSortOrder}
            className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
          >
            {sortOrder === 'desc' ? 'Desc' : 'Asc'}
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isFetching}
            className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-sky-500/50 hover:bg-slate-700 disabled:opacity-50"
          >
            {isFetching ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {isError && (
        <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-950/30 p-4 text-sm text-rose-200">
          {errorMessage ?? 'Unable to load files.'}
        </div>
      )}

      {isLoading ? (
        <div className="mt-6 py-10 text-center text-sm text-slate-400">Loading your files...</div>
      ) : files.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-slate-800 bg-slate-950/40 px-6 py-12 text-center">
          <p className="text-sm font-medium text-slate-300">No files found</p>
          <p className="mt-1 text-xs text-slate-500">
            {search
              ? 'Try clearing your search filter or upload a new file above.'
              : 'Upload your first file using the dropzone above.'}
          </p>
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs font-semibold tracking-wide text-slate-400 uppercase">
                <th className="py-3 pr-4">Name</th>
                <th className="py-3 pr-4">Type</th>
                <th className="py-3 pr-4">Size</th>
                <th className="py-3 pr-4">Uploaded</th>
                <th className="py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {files.map((file) => {
                const isEditing = editingFileId === file.id;
                const isConfirmingDelete = confirmDeleteId === file.id;
                const isDownloading = downloadingFileId === file.id;
                const isDeleting = deletingFileId === file.id;

                return (
                  <tr key={file.id} className="hover:bg-slate-950/40">
                    <td className="py-3.5 pr-4">
                      {isEditing ? (
                        <form
                          onSubmit={(e) => void submitRename(e, file.id)}
                          className="flex items-center gap-2"
                        >
                          <input
                            type="text"
                            value={draftName}
                            onChange={(e) => setDraftName(e.target.value)}
                            maxLength={255}
                            autoFocus
                            aria-label="New file name"
                            className="w-48 rounded-md border border-sky-500/60 bg-slate-950 px-2.5 py-1 text-sm text-white focus:outline-none"
                          />
                          <button
                            type="submit"
                            disabled={isRenaming || draftName.trim().length === 0}
                            className="cursor-pointer rounded-md bg-sky-500 px-2.5 py-1 text-xs font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={cancelRename}
                            className="cursor-pointer rounded-md border border-slate-700 px-2 py-1 text-xs text-slate-300 hover:bg-slate-800"
                          >
                            Cancel
                          </button>
                        </form>
                      ) : (
                        <div>
                          <p className="font-medium text-slate-100">{file.name}</p>
                          {file.name !== file.originalName && (
                            <p className="text-xs text-slate-500">Original: {file.originalName}</p>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 pr-4">
                      <span className="rounded-md border border-slate-700 bg-slate-800/80 px-2 py-0.5 font-mono text-xs text-slate-300">
                        {file.mimeType}
                      </span>
                    </td>

                    <td className="py-3.5 pr-4 text-slate-300">{formatBytes(file.size)}</td>

                    <td className="py-3.5 pr-4 text-xs text-slate-400">
                      {new Date(file.createdAt).toLocaleDateString()} &bull;{' '}
                      {formatTimestamp(file.createdAt)}
                    </td>

                    <td className="py-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => onDownload(file)}
                          disabled={isDownloading}
                          className="cursor-pointer rounded-md border border-sky-500/40 bg-sky-500/10 px-2.5 py-1 text-xs font-medium text-sky-300 transition hover:bg-sky-500/20 disabled:opacity-50"
                        >
                          {isDownloading ? 'Preparing...' : 'Download'}
                        </button>

                        {!isEditing && (
                          <button
                            type="button"
                            onClick={() => startRename(file)}
                            className="cursor-pointer rounded-md border border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-300 transition hover:bg-slate-800"
                          >
                            Rename
                          </button>
                        )}

                        {isConfirmingDelete ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDeleteId(null);
                                onDelete(file);
                              }}
                              disabled={isDeleting}
                              className="cursor-pointer rounded-md bg-rose-500 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-400 disabled:opacity-50"
                            >
                              {isDeleting ? 'Deleting...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="cursor-pointer rounded-md border border-slate-700 px-2 py-1 text-xs text-slate-300 hover:bg-slate-800"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingFileId(null);
                              setConfirmDeleteId(file.id);
                            }}
                            disabled={isDeleting}
                            className="cursor-pointer rounded-md border border-rose-500/30 px-2.5 py-1 text-xs font-medium text-rose-300 transition hover:bg-rose-500/15 disabled:opacity-50"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {pagination && pagination.totalPages > 1 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4 text-xs text-slate-400">
          <span>
            Page {pagination.page} of {pagination.totalPages} ({pagination.totalItems} total)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!pagination.hasPreviousPage}
              onClick={() => onPageChange(pagination.page - 1)}
              className="cursor-pointer rounded-md border border-slate-700 px-3 py-1 font-medium text-slate-200 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={!pagination.hasNextPage}
              onClick={() => onPageChange(pagination.page + 1)}
              className="cursor-pointer rounded-md border border-slate-700 px-3 py-1 font-medium text-slate-200 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
