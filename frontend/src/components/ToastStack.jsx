import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useTrafficStore } from '../store/useTrafficStore';

const KIND_STYLES = {
  success: {
    classes: 'border-signal-green/40 bg-card text-signal-green-text',
    Icon: CheckCircle2,
  },
  warning: {
    classes: 'border-signal-amber/40 bg-card text-signal-amber-text',
    Icon: AlertCircle,
  },
  error: {
    classes: 'border-signal-red/45 bg-card text-signal-red-text',
    Icon: AlertCircle,
  },
  info: {
    classes: 'border-info/40 bg-card text-info',
    Icon: Info,
  },
};

export default function ToastStack() {
  const notices = useTrafficStore((s) => s.notices);
  const dismissNotice = useTrafficStore((s) => s.dismissNotice);

  if (notices.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 right-4 z-40 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
    >
      {notices.map((notice) => {
        const meta = KIND_STYLES[notice.kind] || KIND_STYLES.info;
        const Icon = meta.Icon;
        return (
          <div
            key={notice.id}
            className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs shadow-xl ${meta.classes}`}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p className="flex-1 text-primary">{notice.message}</p>
            <button
              type="button"
              onClick={() => dismissNotice(notice.id)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 text-muted transition hover:text-primary"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
