import { useId, useState } from 'react';
import {
  Loader2,
  LogIn,
  Play,
  ShieldAlert,
  SlidersHorizontal,
  XCircle,
} from 'lucide-react';
import { LANE_LABELS, LANES } from '../constants/traffic';
import { useTrafficStore } from '../store/useTrafficStore';

export default function OperatorControls({ onOpenLogin }) {
  const laneSelectId = useId();
  const reasonInputId = useId();

  const user = useTrafficStore((s) => s.user);
  const activeOverride = useTrafficStore((s) => s.activeOverride);
  const isRunningCycle = useTrafficStore((s) => s.isRunningCycle);
  const isSubmittingOverride = useTrafficStore((s) => s.isSubmittingOverride);
  const triggerCycle = useTrafficStore((s) => s.triggerCycle);
  const submitOverride = useTrafficStore((s) => s.submitOverride);
  const releaseOverride = useTrafficStore((s) => s.releaseOverride);

  const [lane, setLane] = useState(LANES[0]);
  const [reason, setReason] = useState('');

  const handleOverrideSubmit = async (event) => {
    event.preventDefault();
    const cleaned = reason.trim();
    if (!cleaned) return;
    const created = await submitOverride(lane, cleaned);
    if (created) {
      setReason('');
    }
  };

  return (
    <section
      aria-label="Operator Control Panel"
      className="flex flex-col justify-between rounded-2xl border border-line/15 bg-card p-5"
    >
      <div>
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-accent" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-primary">Operator Controls</h2>
          </div>
          {user && (
            <span className="rounded-md border border-line/15 bg-recessed px-2 py-0.5 font-mono text-[11px] text-secondary">
              {user.role} access
            </span>
          )}
        </div>

        {!user ? (
          <div className="rounded-xl border border-line/15 bg-recessed p-5 text-center">
            <p className="text-sm font-medium text-primary">
              Authentication Required for Control Actions
            </p>
            <p className="mt-1 text-xs text-muted">
              Sign in as an <span className="font-mono text-secondary">officer</span> or{' '}
              <span className="font-mono text-secondary">admin</span> to trigger ML detection cycles or
              activate manual emergency overrides.
            </p>
            <button
              type="button"
              onClick={onOpenLogin}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-fg transition hover:bg-accent/90"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              Sign In to Control Room
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Run ML Cycle */}
            <div className="rounded-xl border border-line/15 bg-recessed p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-secondary">
                    Adaptive Signal Cycle
                  </h3>
                  <p className="mt-1 text-xs text-muted">
                    Runs 4-lane YOLO detection, computes PCU density, persists logs, and broadcasts updates.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={triggerCycle}
                disabled={isRunningCycle}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-xs font-semibold text-accent-fg transition hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isRunningCycle ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Running 4-Lane YOLO Pipeline...
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" aria-hidden="true" />
                    Run ML Cycle
                  </>
                )}
              </button>
            </div>

            {/* Emergency Override Form */}
            <form
              onSubmit={handleOverrideSubmit}
              className="space-y-3 rounded-xl border border-line/15 bg-recessed p-4"
            >
              <div className="flex items-center gap-1.5">
                <ShieldAlert className="h-4 w-4 text-signal-amber" aria-hidden="true" />
                <h3 className="text-xs font-semibold uppercase tracking-wide text-secondary">
                  Manual Emergency Override
                </h3>
              </div>

              <div>
                <label
                  htmlFor={laneSelectId}
                  className="mb-1 block text-xs font-medium text-secondary"
                >
                  Target Approach (Hold GREEN)
                </label>
                <select
                  id={laneSelectId}
                  name="lane"
                  value={lane}
                  onChange={(e) => setLane(e.target.value)}
                  className="w-full rounded-lg border border-line/20 bg-inset px-3 py-2 text-sm text-primary"
                >
                  {LANES.map((item) => (
                    <option key={item} value={item}>
                      {LANE_LABELS[item]} Approach
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor={reasonInputId}
                  className="mb-1 block text-xs font-medium text-secondary"
                >
                  Operational Reason
                </label>
                <input
                  id={reasonInputId}
                  name="reason"
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  required
                  maxLength={500}
                  placeholder="e.g., Ambulance corridor clearance"
                  className="field-input w-full rounded-lg border border-line/20 bg-inset px-3 py-2 text-sm text-primary placeholder:text-muted/70"
                />
                <p className="field-error-msg mt-1 text-xs text-signal-red-text">
                  Enter a reason for audit logging.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={isSubmittingOverride}
                  className="flex-1 rounded-lg border border-signal-amber/40 bg-signal-amber/20 px-3.5 py-2 text-xs font-semibold text-signal-amber-text transition hover:bg-signal-amber/30 disabled:opacity-50"
                >
                  {isSubmittingOverride ? 'Applying...' : 'Activate Green Hold'}
                </button>
                {activeOverride?.active && (
                  <button
                    type="button"
                    onClick={releaseOverride}
                    disabled={isSubmittingOverride}
                    className="inline-flex items-center gap-1 rounded-lg border border-signal-red/40 bg-signal-red/15 px-3 py-2 text-xs font-semibold text-signal-red-text transition hover:bg-signal-red/25 disabled:opacity-50"
                  >
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    Clear
                  </button>
                )}
              </div>
            </form>
          </div>
        )}
      </div>
    </section>
  );
}
