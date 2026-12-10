import { HealthStatusCard } from '@/components/HealthStatusCard';
import { StatusBadge } from '@/components/StatusBadge';
import { clientEnv } from '@/utils/env';

export const HealthPage = () => {
  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
        <div>
          <h1 className="text-xl font-bold text-white">Frontend &amp; Backend Health</h1>
          <p className="mt-1 text-sm text-slate-400">
            Client application (<code className="text-sky-300">{clientEnv.appName}</code>) is active
            and polling the Express API via Axios &amp; TanStack Query.
          </p>
        </div>
        <StatusBadge label="Frontend Healthy" tone="healthy" />
      </section>

      <HealthStatusCard />
    </div>
  );
};
