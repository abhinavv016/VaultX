import { useEffect, useState, type FormEvent } from 'react';
import { FolderIcon } from '@/components/FileTypeIcon';
import type { FolderMetadata } from '@/types/api';

interface MoveItemModalProps {
  isOpen: boolean;
  itemName: string;
  currentFolderId: string | null;
  excludeFolderId?: string;
  folders: FolderMetadata[];
  isLoading?: boolean;
  onMove: (targetFolderId: string | null) => Promise<void> | void;
  onCancel: () => void;
}

export const MoveItemModal = ({
  isOpen,
  itemName,
  currentFolderId,
  excludeFolderId,
  folders,
  isLoading = false,
  onMove,
  onCancel,
}: MoveItemModalProps) => {
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(currentFolderId);

  useEffect(() => {
    if (isOpen) {
      setSelectedFolderId(currentFolderId);
    }
  }, [isOpen, currentFolderId]);

  if (!isOpen) {
    return null;
  }

  const availableFolders = folders.filter((folder) => folder.id !== excludeFolderId);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    await onMove(selectedFolderId);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="move-modal-title"
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl"
      >
        <h2 id="move-modal-title" className="text-lg font-semibold text-white">
          Move &ldquo;{itemName}&rdquo;
        </h2>
        <p className="mt-1 text-xs text-slate-400">Select a destination folder in your drive.</p>

        <div className="mt-4 max-h-64 space-y-1.5 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950/70 p-2">
          <button
            type="button"
            onClick={() => setSelectedFolderId(null)}
            className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition ${
              selectedFolderId === null
                ? 'border border-sky-500/40 bg-sky-500/15 text-sky-200'
                : 'border border-transparent text-slate-200 hover:bg-slate-800/70'
            }`}
          >
            <FolderIcon className="h-4 w-4 shrink-0" />
            <span className="font-medium">My Drive (Root)</span>
            {currentFolderId === null && (
              <span className="ml-auto text-xs text-slate-400">Current</span>
            )}
          </button>

          {availableFolders.map((folder) => {
            const isSelected = selectedFolderId === folder.id;
            const isCurrent = currentFolderId === folder.id;
            return (
              <button
                key={folder.id}
                type="button"
                onClick={() => setSelectedFolderId(folder.id)}
                className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition ${
                  isSelected
                    ? 'border border-sky-500/40 bg-sky-500/15 text-sky-200'
                    : 'border border-transparent text-slate-200 hover:bg-slate-800/70'
                }`}
              >
                <FolderIcon className="h-4 w-4 shrink-0" />
                <span className="truncate">{folder.name}</span>
                {isCurrent && <span className="ml-auto text-xs text-slate-400">Current</span>}
              </button>
            );
          })}
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isLoading || selectedFolderId === currentFolderId}
            className="cursor-pointer rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-50"
          >
            {isLoading ? 'Moving...' : 'Move Here'}
          </button>
        </div>
      </form>
    </div>
  );
};
