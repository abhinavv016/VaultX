import { Link } from 'react-router-dom';
import type { FileCategory, UserProfile, UserStorageSummary } from '@/types/api';
import { clientEnv } from '@/utils/env';
import { formatBytes } from '@/utils/formatters';

export type WorkspaceSection = 'drive' | 'all-files' | Exclude<FileCategory, 'all'>;

interface DriveSidebarProps {
  activeSection: WorkspaceSection;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  onSelectSection: (section: WorkspaceSection) => void;
  onNewFolder: () => void;
  onUploadClick: () => void;
  dbUser?: UserProfile;
  summary?: UserStorageSummary;
}

interface NavItem {
  id: WorkspaceSection;
  label: string;
  count?: number;
}

export const DriveSidebar = ({
  activeSection,
  isOpenMobile,
  onCloseMobile,
  onSelectSection,
  onNewFolder,
  onUploadClick,
  dbUser,
  summary,
}: DriveSidebarProps) => {
  const driveItems: NavItem[] = [
    { id: 'drive', label: 'My Drive', count: summary?.totalFolders },
    { id: 'all-files', label: 'All Files', count: summary?.totalFiles },
  ];

  const categoryItems: NavItem[] = [
    { id: 'images', label: 'Images', count: summary?.categories.images.count },
    { id: 'videos', label: 'Videos', count: summary?.categories.videos.count },
    { id: 'documents', label: 'Documents', count: summary?.categories.documents.count },
    { id: 'audio', label: 'Audio', count: summary?.categories.audio.count },
    { id: 'other', label: 'Other Files', count: summary?.categories.other.count },
  ];

  const handleSelect = (section: WorkspaceSection) => {
    onSelectSection(section);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-slate-950 text-slate-100">
      <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-4">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/20 text-sky-400 ring-1 ring-sky-500/40">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-5 w-5"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3 15a4 4 0 0 0 4 4h10a4 4 0 0 0 .8-7.92A5.5 5.5 0 0 0 7.1 8.5 4 4 0 0 0 3 15Z"
              />
            </svg>
          </div>
          <span className="text-lg font-bold tracking-tight text-white">{clientEnv.appName}</span>
        </Link>

        <button
          type="button"
          onClick={onCloseMobile}
          className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          aria-label="Close navigation sidebar"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="h-5 w-5"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div className="space-y-2 px-4 py-4">
        <button
          type="button"
          onClick={() => {
            onUploadClick();
            onCloseMobile();
          }}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-sky-500/20 transition hover:bg-sky-400"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            className="h-4 w-4"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
          </svg>
          Upload Files
        </button>

        <button
          type="button"
          onClick={() => {
            onNewFolder();
            onCloseMobile();
          }}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-200 transition hover:border-sky-500/50 hover:bg-slate-800"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            className="h-4 w-4 text-sky-400"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"
            />
          </svg>
          New Folder
        </button>
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-2" aria-label="Drive navigation">
        <div className="space-y-1">
          <p className="px-3 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Workspace
          </p>
          {driveItems.map((item) => (
            <SidebarButton
              key={item.id}
              item={item}
              isActive={activeSection === item.id}
              onClick={() => handleSelect(item.id)}
            />
          ))}
        </div>

        <div className="space-y-1">
          <p className="px-3 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Categories
          </p>
          {categoryItems.map((item) => (
            <SidebarButton
              key={item.id}
              item={item}
              isActive={activeSection === item.id}
              onClick={() => handleSelect(item.id)}
            />
          ))}
        </div>

        <div className="space-y-1 border-t border-slate-800/80 pt-4">
          <p className="px-3 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Account &amp; System
          </p>
          <Link
            to="/account"
            className="flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-slate-300 transition hover:bg-slate-900 hover:text-white"
          >
            <span>Account &amp; Profile</span>
          </Link>
          <Link
            to="/health"
            className="flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-slate-300 transition hover:bg-slate-900 hover:text-white"
          >
            <span>System Health</span>
          </Link>
        </div>
      </nav>

      <div className="border-t border-slate-800/80 p-4">
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-200">Storage</span>
            <span className="text-sky-300">{dbUser?.storageUsedPercent ?? 0}%</span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-sky-400 transition-all"
              style={{ width: `${Math.max(2, dbUser?.storageUsedPercent ?? 0)}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-slate-400">
            {dbUser
              ? `${formatBytes(dbUser.storageUsed)} of ${formatBytes(dbUser.storageLimit)} used`
              : 'Loading quota...'}
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-64 shrink-0 border-r border-slate-800/80 lg:block">
        {sidebarContent}
      </aside>

      {isOpenMobile && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] border-r border-slate-800">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
};

const SidebarButton = ({
  item,
  isActive,
  onClick,
}: {
  item: NavItem;
  isActive: boolean;
  onClick: () => void;
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-medium transition ${
      isActive
        ? 'border border-sky-500/30 bg-sky-500/15 text-sky-200'
        : 'border border-transparent text-slate-300 hover:bg-slate-900 hover:text-white'
    }`}
  >
    <span>{item.label}</span>
    {item.count !== undefined && (
      <span
        className={`rounded-md px-2 py-0.5 text-xs ${
          isActive ? 'bg-sky-500/20 text-sky-200' : 'bg-slate-900 text-slate-400'
        }`}
      >
        {item.count}
      </span>
    )}
  </button>
);
