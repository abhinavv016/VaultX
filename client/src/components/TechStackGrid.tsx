interface ArchitectureLayer {
  name: string;
  stack: string;
  phase: string;
  description: string;
}

const ARCHITECTURE_LAYERS: ArchitectureLayer[] = [
  {
    name: 'Frontend Application',
    stack: 'React 19, TypeScript, Vite, Tailwind CSS',
    phase: 'Phase 1 Active',
    description: 'Modular SPA with React Router, TanStack Query state caching, and Axios client.',
  },
  {
    name: 'API & Service Layer',
    stack: 'Node.js, Express 5, TypeScript',
    phase: 'Phase 1 Active',
    description: 'Layered routes, controllers, services, config, and centralized error handling.',
  },
  {
    name: 'Database & ORM',
    stack: 'PostgreSQL, Prisma ORM',
    phase: 'Phase 2 Active',
    description: 'Relational metadata for users, folders, files, permissions, and storage quotas.',
  },
  {
    name: 'Authentication & Cloud Storage',
    stack: 'Clerk Auth (Active), AWS S3 SDK v3 (Next)',
    phase: 'Phase 3 Active',
    description:
      'Clerk JWT session verification with PostgreSQL sync; S3 pre-signed URLs coming next.',
  },
];

export const TechStackGrid = () => {
  return (
    <section className="grid gap-4 md:grid-cols-2">
      {ARCHITECTURE_LAYERS.map((layer) => (
        <article
          key={layer.name}
          className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5 transition hover:border-slate-700"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-slate-100">{layer.name}</h3>
            <span className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-sky-300">
              {layer.phase}
            </span>
          </div>
          <p className="mt-1.5 text-xs font-medium text-slate-400">{layer.stack}</p>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">{layer.description}</p>
        </article>
      ))}
    </section>
  );
};
