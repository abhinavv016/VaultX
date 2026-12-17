import { UserButton, useClerk, useUser } from '@clerk/react';
import type { ViewMode } from '@/types/api';

interface DriveTopBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  onOpenMobileMenu: () => void;
  onToggleUploader: () => void;
  showUploader: boolean;
}

export const DriveTopBar = ({
  search,
  onSearchChange,
  viewMode,
  onViewModeChange,
  onOpenMobileMenu,
  onToggleUploader,
  showUploader,
}: DriveTopBarProps) => {
  const { user } = useUser();
  const { signOut } = useClerk();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/90 px-4 py-3 backdrop-blur sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="cursor-pointer rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-300 hover:bg-slate-800 lg:hidden"
            aria-label="Open navigation sidebar"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-5 w-5"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>

          <div className="relative w-full max-w-md">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path strokeLinecap="round" d="m20 20-3.5-3.5" />
            </svg>
            <input
              type="search"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search files in VaultX..."
              aria-label="Search files by filename"
              className="w-full rounded-xl border border-slate-800 bg-slate-900/90 py-2 pr-3.5 pl-10 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div
            className="inline-flex rounded-xl border border-slate-800 bg-slate-900 p-0.5"
            role="group"
            aria-label="Layout view mode"
          >
            <button
              type="button"
              onClick={() => onViewModeChange('grid')}
              className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                viewMode === 'grid'
                  ? 'bg-sky-500/20 text-sky-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              aria-pressed={viewMode === 'grid'}
            >
              Grid
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('list')}
              className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                viewMode === 'list'
                  ? 'bg-sky-500/20 text-sky-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              aria-pressed={viewMode === 'list'}
            >
              List
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleUploader}
            className={`hidden cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold transition sm:inline-flex ${
              showUploader
                ? 'border-sky-500/50 bg-sky-500/15 text-sky-200'
                : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-sky-500/40'
            }`}
          >
            {showUploader ? 'Hide Uploader' : 'Upload'}
          </button>

          <div className="flex items-center gap-2.5 border-l border-slate-800 pl-3">
            <span className="hidden max-w-[140px] truncate text-xs font-medium text-slate-300 md:inline">
              {user?.fullName ?? user?.primaryEmailAddress?.emailAddress}
            </span>
            <UserButton />
            <button
              type="button"
              onClick={() => void signOut({ redirectUrl: '/login' })}
              className="cursor-pointer rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-300 transition hover:border-rose-500/40 hover:text-rose-300"
            >
              Logout
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
