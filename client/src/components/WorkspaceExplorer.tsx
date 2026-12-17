import type { WorkspaceSection } from '@/components/DriveSidebar';
import { FileTypeIcon, FolderIcon } from '@/components/FileTypeIcon';
import { WorkspaceSkeleton } from '@/components/WorkspaceSkeleton';
import type {
  FileMetadata,
  FileSortField,
  FolderBreadcrumb,
  FolderMetadata,
  PaginationMeta,
  SortOrder,
  UserProfile,
  UserStorageSummary,
  ViewMode,
} from '@/types/api';
import { formatBytes, formatTimestamp } from '@/utils/formatters';

interface WorkspaceExplorerProps {
  section: WorkspaceSection;
  viewMode: ViewMode;
  folders: FolderMetadata[];
  files: FileMetadata[];
  breadcrumbs: FolderBreadcrumb[];
  currentFolderId: string | null;
  pagination?: PaginationMeta;
  summary?: UserStorageSummary;
  dbUser?: UserProfile;
  isLoading: boolean;
  isFetching: boolean;
  sortBy: FileSortField;
  sortOrder: SortOrder;
  search: string;
  downloadingFileId?: string;
  onSelectSection: (section: WorkspaceSection) => void;
  onOpenFolder: (folderId: string | null) => void;
  onNewFolder: () => void;
  onClearSearch: () => void;
  onRenameFolder: (folder: FolderMetadata) => void;
  onMoveFolder: (folder: FolderMetadata) => void;
  onDeleteFolder: (folder: FolderMetadata) => void;
  onSelectFileDetails: (file: FileMetadata) => void;
  onDownloadFile: (file: FileMetadata) => void;
  onRenameFile: (file: FileMetadata) => void;
  onMoveFile: (file: FileMetadata) => void;
  onDeleteFile: (file: FileMetadata) => void;
  onSortByChange: (field: FileSortField) => void;
  onToggleSortOrder: () => void;
  onPageChange: (page: number) => void;
  onRefresh: () => void;
}

const SECTION_TITLE: Record<WorkspaceSection, string> = {
  drive: 'My Drive',
  'all-files': 'All Files',
  images: 'Images',
  videos: 'Videos',
  documents: 'Documents',
  audio: 'Audio',
  other: 'Other Files',
};

export const WorkspaceExplorer = ({
  section,
  viewMode,
  folders,
  files,
  breadcrumbs,
  currentFolderId,
  pagination,
  summary,
  dbUser,
  isLoading,
  isFetching,
  sortBy,
  sortOrder,
  search,
  downloadingFileId,
  onSelectSection,
  onOpenFolder,
  onNewFolder,
  onClearSearch,
  onRenameFolder,
  onMoveFolder,
  onDeleteFolder,
  onSelectFileDetails,
  onDownloadFile,
  onRenameFile,
  onMoveFile,
  onDeleteFile,
  onSortByChange,
  onToggleSortOrder,
  onPageChange,
  onRefresh,
}: WorkspaceExplorerProps) => {
  const showFolders = section === 'drive';
  const showOverviewStrip =
    (section === 'drive' && currentFolderId === null) || section === 'all-files';
  const parentFolderId =
    breadcrumbs.length > 1 ? (breadcrumbs[breadcrumbs.length - 2]?.id ?? null) : null;

  return (
    <div className="space-y-6">
      {showOverviewStrip && (
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <OverviewMetricCard
            label="Total Files"
            value={String(summary?.totalFiles ?? 0)}
            subtext="Stored securely in Tigris"
            onClick={() => onSelectSection('all-files')}
          />
          <OverviewMetricCard
            label="Folders"
            value={String(summary?.totalFolders ?? 0)}
            subtext="Hierarchical drive tree"
            onClick={() => onSelectSection('drive')}
          />
          <OverviewMetricCard
            label="Media & Docs"
            value={`${(summary?.categories.images.count ?? 0) + (summary?.categories.documents.count ?? 0)}`}
            subtext={`${summary?.categories.images.count ?? 0} images • ${summary?.categories.documents.count ?? 0} docs`}
            onClick={() => onSelectSection('documents')}
          />
          <OverviewMetricCard
            label="Storage Used"
            value={dbUser ? formatBytes(dbUser.storageUsed) : '0 B'}
            subtext={
              dbUser
                ? `${dbUser.storageUsedPercent}% of ${formatBytes(dbUser.storageLimit)}`
                : 'Quota synced'
            }
          />
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div className="min-w-0">
          {section === 'drive' ? (
            <nav className="flex flex-wrap items-center gap-1.5 text-sm" aria-label="Breadcrumb">
              <button
                type="button"
                onClick={() => onOpenFolder(null)}
                className={`cursor-pointer rounded-lg px-2 py-1 font-semibold transition ${
                  currentFolderId === null
                    ? 'text-white'
                    : 'text-slate-400 hover:bg-slate-900 hover:text-white'
                }`}
              >
                My Drive
              </button>
              {breadcrumbs.map((crumb, idx) => {
                const isLast = idx === breadcrumbs.length - 1;
                return (
                  <span key={crumb.id} className="flex items-center gap-1.5">
                    <span className="text-slate-600">/</span>
                    <button
                      type="button"
                      onClick={() => onOpenFolder(crumb.id)}
                      className={`cursor-pointer rounded-lg px-2 py-1 font-semibold transition ${
                        isLast ? 'text-white' : 'text-slate-400 hover:bg-slate-900 hover:text-white'
                      }`}
                    >
                      {crumb.name}
                    </button>
                  </span>
                );
              })}
            </nav>
          ) : (
            <h1 className="text-xl font-bold text-white">{SECTION_TITLE[section]}</h1>
          )}
          {search && (
            <p className="mt-1 text-xs text-sky-300">Filtering by &ldquo;{search}&rdquo;</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={sortBy}
            onChange={(e) => onSortByChange(e.target.value as FileSortField)}
            aria-label="Sort files by"
            className="rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 focus:border-sky-500 focus:outline-none"
          >
            <option value="createdAt">Sort: Upload Date</option>
            <option value="name">Sort: Name</option>
            <option value="size">Sort: Size</option>
          </select>

          <button
            type="button"
            onClick={onToggleSortOrder}
            className="cursor-pointer rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800"
          >
            {sortOrder === 'desc' ? 'Desc ↓' : 'Asc ↑'}
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isFetching}
            className="cursor-pointer rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-sky-500/40 hover:bg-slate-800 disabled:opacity-50"
          >
            {isFetching ? 'Syncing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {isLoading ? (
        <WorkspaceSkeleton viewMode={viewMode} />
      ) : (
        <div className="space-y-8">
          {showFolders && folders.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
                Folders ({folders.length})
              </h2>

              {viewMode === 'grid' ? (
                <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {folders.map((folder) => (
                    <article
                      key={folder.id}
                      className="group rounded-2xl border border-slate-800 bg-slate-900/60 p-4 transition hover:border-sky-500/40 hover:bg-slate-900"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenFolder(folder.id)}
                        className="flex w-full cursor-pointer items-center gap-3 text-left"
                      >
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 ring-1 ring-sky-500/20">
                          <FolderIcon className="h-5 w-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-white group-hover:text-sky-300">
                            {folder.name}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-400">
                            {folder.subfolderCount} folder(s) &bull; {folder.fileCount} file(s)
                          </p>
                        </div>
                      </button>

                      <div className="mt-3 flex items-center justify-end gap-1.5 border-t border-slate-800/70 pt-2.5 text-xs">
                        <button
                          type="button"
                          onClick={() => onRenameFolder(folder)}
                          className="cursor-pointer rounded-md px-2 py-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
                        >
                          Rename
                        </button>
                        <button
                          type="button"
                          onClick={() => onMoveFolder(folder)}
                          className="cursor-pointer rounded-md px-2 py-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
                        >
                          Move
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteFolder(folder)}
                          className="cursor-pointer rounded-md px-2 py-1 text-rose-400 transition hover:bg-rose-500/15 hover:text-rose-300"
                        >
                          Delete
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/50">
                  <table className="w-full border-collapse text-left text-sm">
                    <tbody className="divide-y divide-slate-800/70">
                      {folders.map((folder) => (
                        <tr key={folder.id} className="hover:bg-slate-950/50">
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() => onOpenFolder(folder.id)}
                              className="flex cursor-pointer items-center gap-3 font-medium text-white hover:text-sky-300"
                            >
                              <FolderIcon className="h-5 w-5 shrink-0" />
                              <span>{folder.name}</span>
                            </button>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-400">
                            {folder.subfolderCount} folders &bull; {folder.fileCount} files
                          </td>
                          <td className="px-4 py-3 text-right text-xs">
                            <div className="inline-flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => onRenameFolder(folder)}
                                className="cursor-pointer rounded-md border border-slate-700 px-2.5 py-1 text-slate-300 hover:bg-slate-800"
                              >
                                Rename
                              </button>
                              <button
                                type="button"
                                onClick={() => onMoveFolder(folder)}
                                className="cursor-pointer rounded-md border border-slate-700 px-2.5 py-1 text-slate-300 hover:bg-slate-800"
                              >
                                Move
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteFolder(folder)}
                                className="cursor-pointer rounded-md border border-rose-500/30 px-2.5 py-1 text-rose-300 hover:bg-rose-500/15"
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          <section className="space-y-3">
            <h2 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
              Files ({pagination?.totalItems ?? files.length})
            </h2>

            {files.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 px-6 py-14 text-center">
                <p className="text-sm font-semibold text-slate-200">
                  {search
                    ? 'No matching files found'
                    : showFolders && folders.length > 0
                      ? 'No files directly in this folder'
                      : 'This space is empty'}
                </p>
                <p className="mt-1 max-w-md text-xs text-slate-400">
                  {search
                    ? 'Try adjusting your search query, clearing the filter, or switching categories.'
                    : section === 'drive' && currentFolderId !== null
                      ? 'Drop files in the upload box above, create a subfolder, or navigate back.'
                      : section === 'drive'
                        ? 'Drop files in the upload box above, or organize your workspace with folders.'
                        : 'No files found in this view yet. Drop files in the upload box above or browse My Drive.'}
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                  {search ? (
                    <>
                      <button
                        type="button"
                        onClick={onClearSearch}
                        className="cursor-pointer rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
                      >
                        Clear Search
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenFolder(null)}
                        className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
                      >
                        Back to My Drive
                      </button>
                    </>
                  ) : section === 'drive' ? (
                    <>
                      <button
                        type="button"
                        onClick={onNewFolder}
                        className="cursor-pointer rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
                      >
                        New Folder
                      </button>
                      {currentFolderId !== null && (
                        <button
                          type="button"
                          onClick={() => onOpenFolder(parentFolderId)}
                          className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
                        >
                          {breadcrumbs.length > 1 ? 'Parent Folder' : 'Back to My Drive'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onSelectSection('all-files')}
                        className="cursor-pointer rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
                      >
                        View All Files
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onOpenFolder(null)}
                        className="cursor-pointer rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
                      >
                        Back to My Drive
                      </button>
                      {section !== 'all-files' ? (
                        <button
                          type="button"
                          onClick={() => onSelectSection('all-files')}
                          className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
                        >
                          View All Files
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={onRefresh}
                          className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
                        >
                          Refresh
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            ) : viewMode === 'grid' ? (
              <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {files.map((file) => (
                  <article
                    key={file.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/60 p-4 transition hover:border-slate-700 hover:bg-slate-900"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectFileDetails(file)}
                      className="flex w-full cursor-pointer items-start gap-3 text-left"
                    >
                      <FileTypeIcon mimeType={file.mimeType} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-white" title={file.name}>
                          {file.name}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-400">
                          {formatBytes(file.size)} &bull; {file.mimeType}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-500">
                          {new Date(file.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    </button>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-1 border-t border-slate-800/70 pt-2.5 text-xs">
                      <button
                        type="button"
                        onClick={() => onDownloadFile(file)}
                        disabled={downloadingFileId === file.id}
                        className="cursor-pointer rounded-md bg-sky-500/10 px-2 py-1 font-medium text-sky-300 hover:bg-sky-500/20 disabled:opacity-50"
                      >
                        {downloadingFileId === file.id ? '...' : 'Download'}
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onSelectFileDetails(file)}
                          className="cursor-pointer rounded-md px-1.5 py-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                        >
                          Info
                        </button>
                        <button
                          type="button"
                          onClick={() => onMoveFile(file)}
                          className="cursor-pointer rounded-md px-1.5 py-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                        >
                          Move
                        </button>
                        <button
                          type="button"
                          onClick={() => onRenameFile(file)}
                          className="cursor-pointer rounded-md px-1.5 py-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                        >
                          Rename
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteFile(file)}
                          className="cursor-pointer rounded-md px-1.5 py-1 text-rose-400 hover:bg-rose-500/15"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/50">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-800 text-xs font-semibold tracking-wide text-slate-400 uppercase">
                      <th className="px-4 py-3">Name</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Size</th>
                      <th className="px-4 py-3">Uploaded</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {files.map((file) => (
                      <tr key={file.id} className="hover:bg-slate-950/40">
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => onSelectFileDetails(file)}
                            className="flex cursor-pointer items-center gap-3 text-left"
                          >
                            <FileTypeIcon mimeType={file.mimeType} size="sm" />
                            <div className="min-w-0">
                              <p className="truncate font-medium text-white hover:text-sky-300">
                                {file.name}
                              </p>
                              {file.name !== file.originalName && (
                                <p className="text-xs text-slate-500">
                                  Original: {file.originalName}
                                </p>
                              )}
                            </div>
                          </button>
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded-md border border-slate-700 bg-slate-800/80 px-2 py-0.5 font-mono text-xs text-slate-300">
                            {file.mimeType}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-300">{formatBytes(file.size)}</td>
                        <td className="px-4 py-3 text-xs text-slate-400">
                          {new Date(file.createdAt).toLocaleDateString()} &bull;{' '}
                          {formatTimestamp(file.createdAt)}
                        </td>
                        <td className="px-4 py-3 text-right text-xs">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onDownloadFile(file)}
                              disabled={downloadingFileId === file.id}
                              className="cursor-pointer rounded-md border border-sky-500/40 bg-sky-500/10 px-2.5 py-1 font-medium text-sky-300 hover:bg-sky-500/20 disabled:opacity-50"
                            >
                              {downloadingFileId === file.id ? '...' : 'Download'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onSelectFileDetails(file)}
                              className="cursor-pointer rounded-md border border-slate-700 px-2 py-1 text-slate-300 hover:bg-slate-800"
                            >
                              Details
                            </button>
                            <button
                              type="button"
                              onClick={() => onMoveFile(file)}
                              className="cursor-pointer rounded-md border border-slate-700 px-2 py-1 text-slate-300 hover:bg-slate-800"
                            >
                              Move
                            </button>
                            <button
                              type="button"
                              onClick={() => onRenameFile(file)}
                              className="cursor-pointer rounded-md border border-slate-700 px-2 py-1 text-slate-300 hover:bg-slate-800"
                            >
                              Rename
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteFile(file)}
                              className="cursor-pointer rounded-md border border-rose-500/30 px-2 py-1 text-rose-300 hover:bg-rose-500/15"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {pagination && pagination.totalPages > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4 text-xs text-slate-400">
                <span>
                  Page {pagination.page} of {pagination.totalPages} ({pagination.totalItems} files)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!pagination.hasPreviousPage}
                    onClick={() => onPageChange(pagination.page - 1)}
                    className="cursor-pointer rounded-lg border border-slate-700 px-3 py-1.5 font-medium text-slate-200 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={!pagination.hasNextPage}
                    onClick={() => onPageChange(pagination.page + 1)}
                    className="cursor-pointer rounded-lg border border-slate-700 px-3 py-1.5 font-medium text-slate-200 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};

const OverviewMetricCard = ({
  label,
  value,
  subtext,
  onClick,
}: {
  label: string;
  value: string;
  subtext: string;
  onClick?: () => void;
}) => {
  const classes =
    'rounded-2xl border border-slate-800 bg-slate-900/60 p-4 text-left transition hover:border-slate-700';

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={`${classes} cursor-pointer`}>
        <p className="text-xs font-medium tracking-wide text-slate-400 uppercase">{label}</p>
        <p className="mt-1.5 text-2xl font-bold text-white">{value}</p>
        <p className="mt-1 text-xs text-slate-400">{subtext}</p>
      </button>
    );
  }

  return (
    <div className={classes}>
      <p className="text-xs font-medium tracking-wide text-slate-400 uppercase">{label}</p>
      <p className="mt-1.5 text-2xl font-bold text-white">{value}</p>
      <p className="mt-1 text-xs text-slate-400">{subtext}</p>
    </div>
  );
};
