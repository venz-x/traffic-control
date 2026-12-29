import { useEffect, useState } from 'react';
import { DEFAULT_JUNCTION_ID, LANES } from '../../constants/traffic';
import { TRACE_MODES } from '../../lib/laneCardV2';
import { computeSignalState } from '../../lib/signalTimeline';
import { useTrafficStore } from '../../store/useTrafficStore';
import LaneCardV2 from './LaneCardV2';

const TRACE_MODE_LABELS = Object.freeze({
  live: 'Live',
  static: 'Static',
  off: 'Off',
});

export default function LaneGridV2() {
  const cycle = useTrafficStore((s) => s.cycle);
  const cycleReceivedAt = useTrafficStore((s) => s.cycleReceivedAt);
  const activeOverride = useTrafficStore((s) => s.activeOverride);
  const snapshotVersion = useTrafficStore((s) => s.snapshotVersion);
  const config = useTrafficStore((s) => s.config);

  const [traceMode, setTraceMode] = useState('live');
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Mirror IntersectionVisualizer.jsx 1s clock so all 4 optical-pod LEDs stay strictly in phase
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const elapsedSeconds = cycleReceivedAt
    ? Math.max(0, Math.floor((nowMs - cycleReceivedAt) / 1000))
    : 0;
  const signal = computeSignalState(cycle, activeOverride, elapsedSeconds);
  const junctionId = config?.junction_id || cycle?.junction_id || DEFAULT_JUNCTION_ID;

  return (
    <section aria-label="4-Lane Camera Snapshots and Telemetry">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-sm font-semibold text-primary">
            4-Lane Camera Snapshots &amp; Vehicle Telemetry
          </h2>
          <span className="rounded border border-accent/30 bg-accent/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-accent">
            HW V2
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Local PCB trace motion control */}
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[11px] text-muted">Traces:</span>
            <div
              role="group"
              aria-label="PCB trace display mode"
              className="inline-flex items-center rounded-lg border border-line/20 bg-inset p-0.5"
            >
              {TRACE_MODES.map((mode) => {
                const active = traceMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTraceMode(mode)}
                    className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${
                      active
                        ? 'bg-card-hover text-primary'
                        : 'text-muted hover:text-secondary'
                    }`}
                  >
                    {TRACE_MODE_LABELS[mode]}
                  </button>
                );
              })}
            </div>
          </div>

          {cycle?.cycle_id && (
            <span className="font-mono text-xs tabular-nums text-muted">
              Cycle: {cycle.cycle_id}
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-x-8 gap-y-6 xl:grid-cols-2">
        {LANES.map((lane) => {
          const rankIdx = cycle?.priority_order?.indexOf(lane);
          return (
            <LaneCardV2
              key={lane}
              lane={lane}
              laneData={cycle?.lanes?.[lane] ?? null}
              cameraStatus={cycle?.data_quality?.camera_status?.[lane] ?? null}
              rank={rankIdx != null && rankIdx >= 0 ? rankIdx + 1 : null}
              snapshotVersion={snapshotVersion}
              hasCycle={Boolean(cycle)}
              activeOverride={activeOverride}
              signalState={signal.laneStates[lane]}
              isActiveLane={signal.activeLane === lane}
              signalMode={signal.mode}
              phase={signal.phase}
              phaseRemaining={signal.phaseRemaining}
              junctionId={junctionId}
              traceMode={traceMode}
            />
          );
        })}
      </div>
    </section>
  );
}
