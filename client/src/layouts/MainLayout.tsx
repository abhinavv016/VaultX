import { Show, UserButton, useClerk, useUser } from '@clerk/react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { clientEnv } from '@/utils/env';

const navLinkClass = ({ isActive }: { isActive: boolean }): string =>
  `rounded-lg px-3 py-1.5 text-sm font-medium transition ${
    isActive
      ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
      : 'text-slate-300 hover:bg-slate-800 hover:text-slate-100 border border-transparent'
  }`;

export const MainLayout = () => {
  const { user } = useUser();
  const { signOut } = useClerk();

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800/80 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link to="/" className="flex items-center gap-3">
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
              <div>
                <span className="text-lg font-bold tracking-tight text-white">
                  {clientEnv.appName}
                </span>
                <span className="ml-2 rounded bg-slate-800 px-2 py-0.5 text-xs font-medium text-slate-400">
                  Phase 3
                </span>
              </div>
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <nav className="flex items-center gap-2" aria-label="Primary navigation">
              <NavLink to="/" end className={navLinkClass}>
                Overview
              </NavLink>
              <Show when="signed-in">
                <NavLink to="/dashboard" className={navLinkClass}>
                  Dashboard
                </NavLink>
                <NavLink to="/account" className={navLinkClass}>
                  Account
                </NavLink>
              </Show>
              <NavLink to="/health" className={navLinkClass}>
                System Health
              </NavLink>
            </nav>

            <Show when="signed-out">
              <div className="flex items-center gap-2 border-l border-slate-800 pl-4">
                <Link
                  to="/login"
                  className="rounded-lg border border-slate-700 px-3 py-1.5 text-sm font-medium text-slate-200 transition hover:bg-slate-800"
                >
                  Sign In
                </Link>
                <Link
                  to="/signup"
                  className="rounded-lg bg-sky-500 px-3 py-1.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400"
                >
                  Sign Up
                </Link>
              </div>
            </Show>

            <Show when="signed-in">
              <div className="flex items-center gap-3 border-l border-slate-800 pl-4">
                <span className="hidden text-xs font-medium text-slate-300 sm:inline">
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
            </Show>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <Outlet />
      </main>

      <footer className="border-t border-slate-900 py-5 text-center text-xs text-slate-500">
        VaultX Cloud File Storage Platform — Authentication &amp; Authorization (Phase 3)
      </footer>
    </div>
  );
};
