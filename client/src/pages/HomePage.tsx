import { Show } from '@clerk/react';
import { Link } from 'react-router-dom';
import { HealthStatusCard } from '@/components/HealthStatusCard';
import { TechStackGrid } from '@/components/TechStackGrid';

export const HomePage = () => {
  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-sky-950/40 p-6 sm:p-8">
        <p className="text-xs font-semibold tracking-widest text-sky-400 uppercase">
          Cloud Storage Architecture
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
          VaultX Workspace Foundation
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
          Production-oriented cloud file storage platform designed for secure uploads, folder
          hierarchies, sharing permissions, and storage quota management. Sign in or create an
          account to access your protected workspace.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <Show when="signed-out">
            <Link
              to="/signup"
              className="rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-sky-400"
            >
              Create Free Account
            </Link>
            <Link
              to="/login"
              className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700"
            >
              Sign In
            </Link>
          </Show>

          <Show when="signed-in">
            <Link
              to="/dashboard"
              className="rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-sky-400"
            >
              Open Dashboard
            </Link>
            <Link
              to="/account"
              className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700"
            >
              Manage Account
            </Link>
          </Show>
        </div>
      </section>

      <HealthStatusCard />

      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-100">System Architecture Overview</h2>
        <TechStackGrid />
      </div>
    </div>
  );
};
