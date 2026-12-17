import type { FileCategory } from '@/types/api';
import { getFileCategoryFromMime } from '@/utils/fileCategory';

const CATEGORY_STYLE: Record<Exclude<FileCategory, 'all'>, { bg: string; text: string }> = {
  images: { bg: 'bg-emerald-500/15 ring-emerald-500/30', text: 'text-emerald-400' },
  videos: { bg: 'bg-violet-500/15 ring-violet-500/30', text: 'text-violet-400' },
  documents: { bg: 'bg-sky-500/15 ring-sky-500/30', text: 'text-sky-400' },
  audio: { bg: 'bg-amber-500/15 ring-amber-500/30', text: 'text-amber-400' },
  other: { bg: 'bg-slate-700/40 ring-slate-600/40', text: 'text-slate-300' },
};

export const FolderIcon = ({ className = 'h-5 w-5' }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    className={`text-sky-400 ${className}`}
    aria-hidden="true"
  >
    <path d="M2 6a2 2 0 0 1 2-2h5.17a2 2 0 0 1 1.41.59l1.42 1.41H20a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6Z" />
  </svg>
);

interface FileTypeIconProps {
  mimeType: string;
  size?: 'sm' | 'md' | 'lg';
}

export const FileTypeIcon = ({ mimeType, size = 'md' }: FileTypeIconProps) => {
  const category = getFileCategoryFromMime(mimeType);
  const style = CATEGORY_STYLE[category];
  const boxSize =
    size === 'sm'
      ? 'h-8 w-8 rounded-lg'
      : size === 'lg'
        ? 'h-12 w-12 rounded-xl'
        : 'h-10 w-10 rounded-xl';
  const iconSize = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-6 w-6' : 'h-5 w-5';

  return (
    <div
      className={`flex shrink-0 items-center justify-center ring-1 ${boxSize} ${style.bg} ${style.text}`}
    >
      {category === 'images' && (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className={iconSize}
        >
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <circle cx="8.5" cy="9.5" r="1.5" />
          <path strokeLinecap="round" strokeLinejoin="round" d="m21 16-5-5-6 6-2-2-5 5" />
        </svg>
      )}
      {category === 'videos' && (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className={iconSize}
        >
          <rect x="3" y="5" width="14" height="14" rx="2" />
          <path strokeLinecap="round" strokeLinejoin="round" d="m17 10 4-2v8l-4-2v-4Z" />
        </svg>
      )}
      {category === 'audio' && (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className={iconSize}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Zm10-2a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z"
          />
        </svg>
      )}
      {category === 'documents' && (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className={iconSize}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"
          />
          <path strokeLinecap="round" strokeLinejoin="round" d="M14 3v5h5M9 13h6M9 17h4" />
        </svg>
      )}
      {category === 'other' && (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className={iconSize}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"
          />
          <path strokeLinecap="round" strokeLinejoin="round" d="M14 3v5h5" />
        </svg>
      )}
    </div>
  );
};
