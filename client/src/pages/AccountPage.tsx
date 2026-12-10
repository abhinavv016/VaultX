import { UserProfile, useClerk, useUser } from '@clerk/react';
import { useCurrentUser, useSyncCurrentUser } from '@/hooks/useCurrentUser';
import { formatBytes } from '@/utils/formatters';

export const AccountPage = () => {
  const { user: clerkUser } = useUser();
  const { signOut } = useClerk();
  const { data: dbUser, isLoading, isError, error } = useCurrentUser();
  const syncMutation = useSyncCurrentUser();

  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
        <div className="flex items-center gap-4">
          {clerkUser?.imageUrl ? (
            <img
              src={clerkUser.imageUrl}
              alt={clerkUser.fullName ?? 'Account avatar'}
              className="h-14 w-14 rounded-full border border-slate-700 object-cover"
            />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-sky-500/20 text-lg font-bold text-sky-300">
              {(clerkUser?.firstName?.[0] ?? 'U').toUpperCase()}
            </div>
          )}

          <div>
            <h1 className="text-xl font-bold text-white">
              {clerkUser?.fullName ?? clerkUser?.username ?? 'Account Settings'}
            </h1>
            <p className="text-sm text-slate-400">
              {clerkUser?.primaryEmailAddress?.emailAddress ?? dbUser?.email}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => syncMutation.mutate()}
            disabled={syncMutation.isPending}
            className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:border-sky-500/50 hover:bg-slate-700 disabled:opacity-50"
          >
            {syncMutation.isPending ? 'Syncing...' : 'Refresh PostgreSQL Sync'}
          </button>
          <button
            type="button"
            onClick={() => void signOut({ redirectUrl: '/login' })}
            className="cursor-pointer rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-sm font-medium text-rose-300 transition hover:bg-rose-500/20"
          >
            Sign Out
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6">
        <h2 className="text-base font-semibold text-white">PostgreSQL Account Record</h2>
        {isLoading && <p className="mt-3 text-sm text-slate-400">Loading account record...</p>}
        {isError && <p className="mt-3 text-sm text-rose-300">{error.message}</p>}
        {dbUser && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <InfoTile label="Database ID" value={dbUser.id} mono />
            <InfoTile label="Clerk ID" value={dbUser.clerkId} mono />
            <InfoTile label="Storage Used" value={formatBytes(dbUser.storageUsed)} />
            <InfoTile label="Storage Limit" value={formatBytes(dbUser.storageLimit)} />
          </div>
        )}
      </section>

      <section className="flex justify-center overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/40 p-4 sm:p-6">
        <UserProfile routing="hash" />
      </section>
    </div>
  );
};

interface InfoTileProps {
  label: string;
  value: string;
  mono?: boolean;
}

const InfoTile = ({ label, value, mono = false }: InfoTileProps) => (
  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
    <p className="text-xs font-medium tracking-wide text-slate-400 uppercase">{label}</p>
    <p
      className={`mt-1 truncate text-sm font-semibold text-slate-100 ${mono ? 'font-mono text-xs' : ''}`}
      title={value}
    >
      {value}
    </p>
  </div>
);
