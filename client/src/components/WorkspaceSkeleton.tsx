import type { ViewMode } from '@/types/api';

export const WorkspaceSkeleton = ({ viewMode }: { viewMode: ViewMode }) => {
  if (viewMode === 'list') {
    return (
      <div className="space-y-2.5">
        {Array.from({ length: 5 }).map((_, index) => (
          <div
            key={index}
            className="flex h-14 animate-pulse items-center justify-between rounded-xl border border-slate-800/70 bg-slate-900/50 px-4"
          >
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 rounded-lg bg-slate-800" />
              <div className="h-3.5 w-44 rounded bg-slate-800" />
            </div>
            <div className="hidden h-3 w-24 rounded bg-slate-800 sm:block" />
            <div className="h-7 w-28 rounded bg-slate-800" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: 8 }).map((_, index) => (
        <div
          key={index}
          className="h-36 animate-pulse rounded-2xl border border-slate-800/70 bg-slate-900/50 p-4"
        >
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-slate-800" />
            <div className="space-y-2">
              <div className="h-3.5 w-28 rounded bg-slate-800" />
              <div className="h-2.5 w-16 rounded bg-slate-800" />
            </div>
          </div>
          <div className="mt-8 h-3 w-24 rounded bg-slate-800" />
        </div>
      ))}
    </div>
  );
};
