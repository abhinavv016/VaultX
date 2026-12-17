import { FileTypeIcon } from '@/components/FileTypeIcon';
import type { FileMetadata, FolderMetadata } from '@/types/api';
import { getFileCategoryFromMime } from '@/utils/fileCategory';
import { formatBytes, formatTimestamp } from '@/utils/formatters';

interface FileDetailsDrawerProps {
  file: FileMetadata | null;
  folders: FolderMetadata[];
  onClose: () => void;
  onDownload: (file: FileMetadata) => void;
  onRename: (file: FileMetadata) => void;
  onMove: (file: FileMetadata) => void;
  onDelete: (file: FileMetadata) => void;
  isDownloading?: boolean;
}

export const FileDetailsDrawer = ({
  file,
  folders,
  onClose,
  onDownload,
  onRename,
  onMove,
  onDelete,
  isDownloading = false,
}: FileDetailsDrawerProps) => {
  if (!file) {
    return null;
  }

  const folderName = file.folderId
    ? (folders.find((f) => f.id === file.folderId)?.name ?? 'Subfolder')
    : 'My Drive (Root)';
  const category = getFileCategoryFromMime(file.mimeType);

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-slate-950/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="File details"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-md flex-col border-l border-slate-800 bg-slate-900 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex min-w-0 items-center gap-3">
            <FileTypeIcon mimeType={file.mimeType} size="lg" />
            <div className="min-w-0">
              <h2 className="truncate text-base font-semibold text-white" title={file.name}>
                {file.name}
              </h2>
              <p className="text-xs capitalize text-slate-400">{category} file</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-300 transition hover:bg-slate-800"
          >
            Close
          </button>
        </div>

        <div className="mt-5 flex-1 space-y-4 overflow-y-auto text-sm">
          <DetailRow label="Original Filename" value={file.originalName} />
          <DetailRow label="Location" value={folderName} />
          <DetailRow label="MIME Type" value={file.mimeType} mono />
          <DetailRow label="File Size" value={formatBytes(file.size)} />
          <DetailRow label="Storage Provider" value={file.storageProvider.toUpperCase()} />
          <DetailRow label="Bucket" value={file.bucket} mono />
          <DetailRow label="Object Key" value={file.objectKey} mono />
          <DetailRow label="SHA-256 / ETag" value={file.checksum ?? 'Not provided'} mono />
          <DetailRow
            label="Uploaded"
            value={`${new Date(file.createdAt).toLocaleDateString()} • ${formatTimestamp(file.createdAt)}`}
          />
          <DetailRow
            label="Last Modified"
            value={`${new Date(file.updatedAt).toLocaleDateString()} • ${formatTimestamp(file.updatedAt)}`}
          />
        </div>

        <div className="mt-6 grid grid-cols-2 gap-2.5 border-t border-slate-800 pt-4">
          <button
            type="button"
            onClick={() => onDownload(file)}
            disabled={isDownloading}
            className="cursor-pointer rounded-lg bg-sky-500 px-3 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-50"
          >
            {isDownloading ? 'Preparing...' : 'Download'}
          </button>
          <button
            type="button"
            onClick={() => onMove(file)}
            className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
          >
            Move
          </button>
          <button
            type="button"
            onClick={() => onRename(file)}
            className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
          >
            Rename
          </button>
          <button
            type="button"
            onClick={() => onDelete(file)}
            className="cursor-pointer rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20"
          >
            Delete
          </button>
        </div>
      </aside>
    </div>
  );
};

const DetailRow = ({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) => (
  <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3">
    <p className="text-xs font-medium tracking-wide text-slate-400 uppercase">{label}</p>
    <p
      className={`mt-1 break-all text-slate-100 ${mono ? 'font-mono text-xs text-sky-200' : 'text-sm'}`}
    >
      {value}
    </p>
  </div>
);
