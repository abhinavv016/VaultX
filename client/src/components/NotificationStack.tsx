import type { AppNotification } from '@/types/api';

interface NotificationStackProps {
  notifications: AppNotification[];
  onDismiss: (id: string) => void;
}

const TONE_CLASSES: Record<AppNotification['type'], string> = {
  success: 'border-emerald-500/40 bg-emerald-950/70 text-emerald-100',
  error: 'border-rose-500/40 bg-rose-950/70 text-rose-100',
  info: 'border-sky-500/40 bg-sky-950/70 text-sky-100',
};

export const NotificationStack = ({ notifications, onDismiss }: NotificationStackProps) => {
  if (notifications.length === 0) {
    return null;
  }

  return (
    <div className="space-y-2" aria-live="polite" aria-label="Notifications">
      {notifications.map((item) => (
        <div
          key={item.id}
          className={`flex items-start justify-between gap-4 rounded-xl border px-4 py-3 text-sm shadow-lg ${TONE_CLASSES[item.type]}`}
        >
          <div>
            <p className="font-semibold">{item.title}</p>
            <p className="mt-0.5 text-xs opacity-90">{item.message}</p>
          </div>
          <button
            type="button"
            onClick={() => onDismiss(item.id)}
            className="cursor-pointer rounded px-2 py-0.5 text-xs font-medium opacity-75 transition hover:bg-white/10 hover:opacity-100"
            aria-label={`Dismiss ${item.title}`}
          >
            Dismiss
          </button>
        </div>
      ))}
    </div>
  );
};
