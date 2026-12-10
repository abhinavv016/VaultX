import { useUser } from '@clerk/react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '@/components/StatusBadge';
import { useCurrentUser, useSyncCurrentUser } from '@/hooks/useCurrentUser';
import { formatBytes } from '@/utils/formatters';

export const DashboardPage = () => {
  const { user: clerkUser } = useUser();
  const { data: dbUser, isLoading, isError, error } = useCurrentUser();
  const syncMutation = useSyncCurrentUser();

  const displayName =
    dbUser?.name ?? clerkUser?.fullName ?? clerkUser?.primaryEmailAddress?.emailAddress ?? 'User';

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-sky-950/30 p-6">
        <div>
          <p className="text-xs font-semibold tracking-widest text-sky-400 uppercase">
            Protected Workspace
          </p>
          <h1 className="mt-1 text-2xl font-bold text-white">Welcome back, {displayName}</h1>
          <p className="mt-1 text-sm text-slate-400">
            Authenticated via Clerk and synchronized with VaultX PostgreSQL storage metadata.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge
            label={
              isLoading ? 'Syncing Profile...' : isError ? 'Backend Sync Error' : 'Session Verified'
            }
            tone={isLoading ? 'loading' : isError ? 'error' : 'healthy'}
          />
          <button
            type="button"
            onClick={() => syncMutation.mutate()}
            disabled={syncMutation.isPending}
            className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-1.5 text-sm font-medium text-slate-200 transition hover:border-sky-500/50 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {syncMutation.isPending ? 'Syncing...' : 'Sync Profile'}
          </button>
          <Link
            to="/account"
            className="rounded-lg bg-sky-500 px-3.5 py-1.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400"
          >
            Account &amp; Profile
          </Link>
        </div>
      </section>

      {isError && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-950/30 p-4 text-sm text-rose-200">
          <p className="font-medium">Unable to load synchronized backend profile.</p>
          <p className="mt-1 text-rose-300/90">{error.message}</p>
        </div>
      )}

      {dbUser && (
        <div className="grid gap-4 md:grid-cols-2">
          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
            <h2 className="text-base font-semibold text-white">Authenticated Identity</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-4 border-b border-slate-800/70 pb-2">
                <dt className="text-slate-400">Email</dt>
                <dd className="font-medium text-slate-100">{dbUser.email}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-800/70 pb-2">
                <dt className="text-slate-400">Database User ID</dt>
                <dd className="truncate font-mono text-xs text-sky-300">{dbUser.id}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-400">Clerk ID</dt>
                <dd className="truncate font-mono text-xs text-slate-300">{dbUser.clerkId}</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">Storage Quota</h2>
              <span className="text-xs font-medium text-sky-300">
                {dbUser.storageUsedPercent}% used
              </span>
            </div>
            <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-sky-400 transition-all"
                style={{ width: `${Math.max(2, dbUser.storageUsedPercent)}%` }}
              />
            </div>
            <p className="mt-3 text-sm text-slate-300">
              {formatBytes(dbUser.storageUsed)} of {formatBytes(dbUser.storageLimit)} allocated
            </p>
            <p className="mt-2 text-xs text-slate-500">
              File uploads and folder management APIs will be enabled in the next phase.
            </p>
          </section>
        </div>
      )}
    </div>
  );
};
