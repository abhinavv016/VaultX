import { useRef, useState, type ChangeEvent, type DragEvent, type KeyboardEvent } from 'react';
import { MAX_UPLOAD_SIZE_BYTES } from '@/services/fileService';
import type { UploadQueueItem } from '@/types/api';
import { formatBytes } from '@/utils/formatters';

interface FileUploaderProps {
  queue: UploadQueueItem[];
  destinationLabel?: string;
  onSelectFiles: (files: FileList | File[]) => void;
  onCancelUpload: (localId: string) => void;
  onRetryUpload: (localId: string) => void;
  onClearFinished: () => void;
}

const STATUS_BADGE: Record<UploadQueueItem['status'], string> = {
  queued: 'text-slate-300 bg-slate-800 border-slate-700',
  uploading: 'text-sky-300 bg-sky-500/10 border-sky-500/30',
  verifying: 'text-amber-300 bg-amber-500/10 border-amber-500/30',
  completed: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30',
  error: 'text-rose-300 bg-rose-500/10 border-rose-500/30',
  cancelled: 'text-slate-400 bg-slate-800 border-slate-700',
};

const STATUS_LABEL: Record<UploadQueueItem['status'], string> = {
  queued: 'Queued',
  uploading: 'Uploading',
  verifying: 'Verifying',
  completed: 'Uploaded',
  error: 'Failed',
  cancelled: 'Cancelled',
};

export const FileUploader = ({
  queue,
  destinationLabel = 'My Drive',
  onSelectFiles,
  onCancelUpload,
  onRetryUpload,
  onClearFinished,
}: FileUploaderProps) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files.length > 0) {
      onSelectFiles(event.target.files);
      event.target.value = '';
    }
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isDragging) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    if (event.dataTransfer.files && event.dataTransfer.files.length > 0) {
      onSelectFiles(event.dataTransfer.files);
    }
  };

  const openFilePicker = () => {
    inputRef.current?.click();
  };

  const handleDropzoneKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openFilePicker();
    }
  };

  const hasFinished = queue.some(
    (item) => item.status === 'completed' || item.status === 'error' || item.status === 'cancelled',
  );

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-white">Upload Files</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Destination: <span className="font-medium text-sky-300">{destinationLabel}</span> &bull;
            Max {Math.round(MAX_UPLOAD_SIZE_BYTES / (1024 * 1024))} MB per file
          </p>
        </div>

        <div>
          <input
            ref={inputRef}
            type="file"
            multiple
            onChange={handleFileChange}
            className="hidden"
            aria-label="Select files to upload"
          />
          <button
            type="button"
            onClick={openFilePicker}
            className="cursor-pointer rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-sky-400"
          >
            Select Files
          </button>
        </div>
      </div>

      <div
        onClick={openFilePicker}
        onKeyDown={handleDropzoneKeyDown}
        onDragOver={handleDragOver}
        onDragEnter={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        role="button"
        tabIndex={0}
        aria-label="Click or drag and drop files to upload"
        className={`mt-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition focus:border-sky-400 focus:outline-none ${
          isDragging
            ? 'border-sky-400 bg-sky-500/10'
            : 'border-slate-700 bg-slate-950/50 hover:border-sky-500/50 hover:bg-slate-900/60'
        }`}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          className="h-9 w-9 text-sky-400"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 16V4m0 0-4 4m4-4 4 4M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"
          />
        </svg>
        <p className="mt-3 text-sm font-medium text-slate-200">
          {isDragging
            ? 'Drop files to upload immediately'
            : 'Drag and drop files here, or click to browse'}
        </p>
        <p className="mt-1 text-xs text-slate-400">
          Supports multiple files with real-time progress tracking
        </p>
      </div>

      {queue.length > 0 && (
        <div className="mt-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold tracking-wide text-slate-400 uppercase">
              Upload Queue ({queue.length})
            </h3>
            {hasFinished && (
              <button
                type="button"
                onClick={onClearFinished}
                className="cursor-pointer text-xs font-medium text-slate-400 transition hover:text-slate-200"
              >
                Clear finished
              </button>
            )}
          </div>

          <ul className="space-y-2.5">
            {queue.map((item) => (
              <li
                key={item.localId}
                className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-100">{item.fileName}</p>
                    <p className="text-xs text-slate-400">
                      {formatBytes(item.fileSize)} &bull; {item.mimeType}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE[item.status]}`}
                    >
                      {STATUS_LABEL[item.status]} ({item.progress}%)
                    </span>

                    {item.status === 'uploading' && (
                      <button
                        type="button"
                        onClick={() => onCancelUpload(item.localId)}
                        className="cursor-pointer rounded-md border border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-300 transition hover:border-rose-500/40 hover:text-rose-300"
                      >
                        Cancel
                      </button>
                    )}

                    {(item.status === 'error' || item.status === 'cancelled') && (
                      <button
                        type="button"
                        onClick={() => onRetryUpload(item.localId)}
                        className="cursor-pointer rounded-md border border-sky-500/40 bg-sky-500/10 px-2.5 py-1 text-xs font-medium text-sky-300 transition hover:bg-sky-500/20"
                      >
                        Retry
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all ${
                      item.status === 'error'
                        ? 'bg-rose-500'
                        : item.status === 'completed'
                          ? 'bg-emerald-400'
                          : 'bg-sky-400'
                    }`}
                    style={{ width: `${item.progress}%` }}
                  />
                </div>

                {item.errorMessage && (
                  <p className="mt-2 text-xs text-rose-300">{item.errorMessage}</p>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
