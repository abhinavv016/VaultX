type BadgeTone = 'healthy' | 'loading' | 'error' | 'neutral';

interface StatusBadgeProps {
  label: string;
  tone: BadgeTone;
}

const TONE_STYLES: Record<BadgeTone, string> = {
  healthy: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  loading: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  error: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
  neutral: 'border-slate-700 bg-slate-800/70 text-slate-300',
};

const DOT_STYLES: Record<BadgeTone, string> = {
  healthy: 'bg-emerald-400',
  loading: 'bg-amber-400 animate-pulse',
  error: 'bg-rose-400',
  neutral: 'bg-slate-400',
};

export const StatusBadge = ({ label, tone }: StatusBadgeProps) => {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${TONE_STYLES[tone]}`}
    >
      <span className={`h-2 w-2 rounded-full ${DOT_STYLES[tone]}`} />
      {label}
    </span>
  );
};
