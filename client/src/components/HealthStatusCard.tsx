import { StatusBadge } from '@/components/StatusBadge';
import { useHealthCheck } from '@/hooks/useHealthCheck';
import { clientEnv } from '@/utils/env';
import { formatTimestamp, formatUptime } from '@/utils/formatters';

export const HealthStatusCard = () => {
  const { data, isLoading, isFetching, isError, error, refetch } = useHealthCheck();

  const tone = isLoading || isFetching ? 'loading' : isError ? 'error' : 'healthy';
  const statusLabel =
    isLoading || isFetching ? 'Checking API...' : isError ? 'Backend Unreachable' : 'API Connected';

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-xl shadow-slate-950/50">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-100">Backend Connection Status</h2>
          <p className="mt-1 text-sm text-slate-400">
            Endpoint: <code className="text-sky-300">{clientEnv.apiBaseUrl}/health</code>
          </p>
        </div>

        <div className="flex items-center gap-3">
          <StatusBadge label={statusLabel} tone={tone} />
          <button
            type="button"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-1.5 text-sm font-medium text-slate-200 transition hover:border-sky-500/50 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isFetching ? 'Checking...' : 'Re-check'}
          </button>
        </div>
      </div>

      {isError && (
        <div className="mt-5 rounded-xl border border-rose-500/30 bg-rose-950/30 p-4 text-sm text-rose-200">
          <p className="font-medium">Could not reach VaultX backend server.</p>
          <p className="mt-1 text-rose-300/90">{error.message}</p>
        </div>
      )}

      {data && (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <MetricTile label="Service" value={data.health.service} />
          <MetricTile label="Environment" value={data.health.environment} />
          <MetricTile label="Version" value={`v${data.health.version}`} />
          <MetricTile label="Uptime" value={formatUptime(data.health.uptimeSeconds)} />
          <MetricTile label="Latency" value={`${data.latencyMs} ms`} />
          <MetricTile label="Last Checked" value={formatTimestamp(data.health.timestamp)} />
        </div>
      )}
    </section>
  );
};

interface MetricTileProps {
  label: string;
  value: string;
}

const MetricTile = ({ label, value }: MetricTileProps) => (
  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
    <p className="text-xs font-medium tracking-wide text-slate-400 uppercase">{label}</p>
    <p className="mt-1 truncate text-sm font-semibold text-slate-100">{value}</p>
  </div>
);
