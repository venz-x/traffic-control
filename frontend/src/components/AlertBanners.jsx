import { AlertTriangle, ShieldAlert, XCircle } from 'lucide-react';
import { LANE_LABELS, LANES } from '../constants/traffic';
import { useTrafficStore } from '../store/useTrafficStore';

export default function AlertBanners() {
  const cycle = useTrafficStore((s) => s.cycle);
  const activeOverride = useTrafficStore((s) => s.activeOverride);
  const user = useTrafficStore((s) => s.user);
  const isSubmittingOverride = useTrafficStore((s) => s.isSubmittingOverride);
  const releaseOverride = useTrafficStore((s) => s.releaseOverride);

  const isFallback = Boolean(cycle?.data_quality?.fallback_mode);
  const failedLanes = isFallback
    ? LANES.filter((lane) => cycle?.data_quality?.camera_status?.[lane] === 'error')
    : [];

  const hasOverride = Boolean(activeOverride?.active);

  if (!isFallback && !hasOverride) {
    return null;
  }

  return (
    <div className="space-y-3" role="region" aria-label="Operational alerts">
      {hasOverride && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-signal-red/40 bg-signal-red/15 px-4 py-3 text-signal-red-text"
        >
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-signal-red" aria-hidden="true" />
            <div className="text-sm">
              <p className="font-semibold text-primary">
                Emergency Override Active — {LANE_LABELS[activeOverride.lane] ?? activeOverride.lane} Lane Locked GREEN
              </p>
              <p className="mt-0.5 text-xs text-signal-red-text">
                Activated by{' '}
                <span className="font-mono font-medium text-primary">
                  {activeOverride.username || `user #${activeOverride.user_id}`}
                </span>
                {' · '}
                Reason: <span className="text-primary">{activeOverride.reason}</span>
              </p>
            </div>
          </div>
          {user && (
            <button
              type="button"
              onClick={releaseOverride}
              disabled={isSubmittingOverride}
              className="inline-flex items-center gap-1.5 rounded-lg border border-signal-red/50 bg-inset px-3 py-1.5 text-xs font-semibold text-signal-red-text transition hover:bg-signal-red/20 disabled:opacity-50"
            >
              <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
              {isSubmittingOverride ? 'Clearing...' : 'Clear Override'}
            </button>
          )}
        </div>
      )}

      {isFallback && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-signal-amber/40 bg-signal-amber/15 px-4 py-3 text-signal-amber-text"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-signal-amber" aria-hidden="true" />
          <div className="text-sm">
            <p className="font-semibold text-primary">
              Fallback Safe Mode Active — Equal Timing Split Applied
            </p>
            <p className="mt-0.5 text-xs text-signal-amber-text">
              {failedLanes.length > 0
                ? `Camera feed error detected on: ${failedLanes.map((l) => LANE_LABELS[l]).join(', ')}. `
                : 'One or more camera feeds reported an error. '}
              Running deterministic equal green split across all 4 approaches until feeds recover.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
