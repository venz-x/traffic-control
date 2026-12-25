import { useEffect, useState } from 'react';
import { Clock, Compass, ShieldAlert } from 'lucide-react';
import { LANE_LABELS, LANE_SHORT } from '../constants/traffic';
import { computeSignalState } from '../lib/signalTimeline';
import { useTrafficStore } from '../store/useTrafficStore';

function SignalHead({ state, orientation = 'vertical' }) {
  const isVertical = orientation === 'vertical';
  return (
    <div
      className={`inline-flex ${
        isVertical ? 'flex-col' : 'flex-row'
      } items-center gap-1.5 rounded-lg border border-line/20 bg-inset p-1.5`}
      aria-label={`Signal ${state}`}
    >
      <span
        className={`h-3 w-3 rounded-full transition ${
          state === 'red' ? 'bg-signal-red signal-glow-red' : 'bg-signal-off'
        }`}
      />
      <span
        className={`h-3 w-3 rounded-full transition ${
          state === 'yellow' ? 'bg-signal-amber signal-glow-amber' : 'bg-signal-off'
        }`}
      />
      <span
        className={`h-3 w-3 rounded-full transition ${
          state === 'green' ? 'bg-signal-green signal-glow-green' : 'bg-signal-off'
        }`}
      />
    </div>
  );
}

function ApproachBadge({ lane, signalState, laneData, isActive }) {
  const stateClasses =
    signalState === 'green'
      ? 'border-signal-green/45 bg-signal-green/15 text-signal-green-text'
      : signalState === 'yellow'
      ? 'border-signal-amber/45 bg-signal-amber/15 text-signal-amber-text'
      : signalState === 'red'
      ? 'border-signal-red/30 bg-card text-secondary'
      : 'border-line/15 bg-card text-muted';

  return (
    <div
      className={`flex flex-col items-center gap-1.5 rounded-xl border px-3 py-2 text-center transition ${stateClasses} ${
        isActive ? 'ring-1 ring-accent/40' : ''
      }`}
    >
      <div className="flex items-center gap-1.5">
        <span className="font-mono text-xs font-bold tracking-wider">
          {LANE_LABELS[lane].toUpperCase()}
        </span>
      </div>
      <SignalHead
        state={signalState}
        orientation={lane === 'east' || lane === 'west' ? 'horizontal' : 'vertical'}
      />
      <div className="font-mono text-[11px] tabular-nums text-secondary">
        {laneData ? `${laneData.green_s}s G · ${laneData.pcu_score.toFixed(1)} PCU` : 'No data'}
      </div>
    </div>
  );
}

export default function IntersectionVisualizer() {
  const cycle = useTrafficStore((s) => s.cycle);
  const cycleReceivedAt = useTrafficStore((s) => s.cycleReceivedAt);
  const activeOverride = useTrafficStore((s) => s.activeOverride);

  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const elapsedSeconds = cycleReceivedAt
    ? Math.max(0, Math.floor((nowMs - cycleReceivedAt) / 1000))
    : 0;
  const signal = computeSignalState(cycle, activeOverride, elapsedSeconds);

  const phaseBadge =
    signal.mode === 'override'
      ? {
          text: 'OVERRIDE HOLD',
          classes: 'border-signal-red/45 bg-signal-red/15 text-signal-red-text',
        }
      : signal.phase === 'green'
      ? {
          text: 'GREEN PHASE',
          classes: 'border-signal-green/45 bg-signal-green/15 text-signal-green-text',
        }
      : signal.phase === 'yellow'
      ? {
          text: 'YELLOW CLEARANCE',
          classes: 'border-signal-amber/45 bg-signal-amber/15 text-signal-amber-text',
        }
      : signal.phase === 'all_red'
      ? {
          text: 'ALL-RED SAFETY',
          classes: 'border-signal-red/45 bg-signal-red/15 text-signal-red-text',
        }
      : {
          text: 'AWAITING CYCLE',
          classes: 'border-line/20 bg-inset text-muted',
        };

  return (
    <section
      aria-label="Live 4-Way Intersection Visualizer"
      className="rounded-2xl border border-line/15 bg-card p-5"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Compass className="h-4 w-4 text-accent" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-primary">
            Live 4-Way Intersection Signal State
          </h2>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${phaseBadge.classes}`}
        >
          {signal.mode === 'override' && <ShieldAlert className="h-3 w-3" aria-hidden="true" />}
          {phaseBadge.text}
        </span>
      </div>

      {/* 4-Way Crossroad Canvas */}
      <div className="relative mx-auto grid max-w-xl grid-cols-3 grid-rows-3 items-center justify-items-center gap-3 rounded-xl border border-line/15 bg-inset p-4">
        {/* Road axis bands */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-3 left-1/2 w-20 -translate-x-1/2 border-x border-dashed border-line/15 bg-recessed/70"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-3 top-1/2 h-20 -translate-y-1/2 border-y border-dashed border-line/15 bg-recessed/70"
        />

        {/* North */}
        <div className="relative z-10 col-start-2 row-start-1">
          <ApproachBadge
            lane="north"
            signalState={signal.laneStates.north}
            laneData={cycle?.lanes?.north}
            isActive={signal.activeLane === 'north'}
          />
        </div>

        {/* West */}
        <div className="relative z-10 col-start-1 row-start-2">
          <ApproachBadge
            lane="west"
            signalState={signal.laneStates.west}
            laneData={cycle?.lanes?.west}
            isActive={signal.activeLane === 'west'}
          />
        </div>

        {/* Center Countdown Hub */}
        <div className="relative z-10 col-start-2 row-start-2 flex h-28 w-28 flex-col items-center justify-center rounded-2xl border border-line/25 bg-recessed p-2 text-center shadow-lg">
          {signal.mode === 'override' ? (
            <>
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-signal-red-text">
                HOLD
              </span>
              <span className="mt-0.5 font-mono text-xl font-bold text-signal-green-text">
                {LANE_LABELS[signal.activeLane]?.toUpperCase()}
              </span>
              <span className="mt-0.5 text-[10px] text-muted">Manual Lock</span>
            </>
          ) : signal.mode === 'auto' ? (
            <>
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
                {LANE_LABELS[signal.activeLane]}
              </span>
              <span className="font-mono text-3xl font-bold tabular-nums leading-tight text-primary">
                {signal.phaseRemaining}s
              </span>
              <span className="text-[10px] font-medium uppercase text-secondary">
                {signal.phase.replace('_', ' ')}
              </span>
            </>
          ) : (
            <>
              <Clock className="h-5 w-5 text-muted" aria-hidden="true" />
              <span className="mt-1 text-[11px] font-medium text-muted">No Cycle</span>
            </>
          )}
        </div>

        {/* East */}
        <div className="relative z-10 col-start-3 row-start-2">
          <ApproachBadge
            lane="east"
            signalState={signal.laneStates.east}
            laneData={cycle?.lanes?.east}
            isActive={signal.activeLane === 'east'}
          />
        </div>

        {/* South */}
        <div className="relative z-10 col-start-2 row-start-3">
          <ApproachBadge
            lane="south"
            signalState={signal.laneStates.south}
            laneData={cycle?.lanes?.south}
            isActive={signal.activeLane === 'south'}
          />
        </div>
      </div>

      {/* Priority Queue & Cycle Progress */}
      <div className="mt-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-muted">Priority Order:</span>
            {cycle?.priority_order?.length ? (
              cycle.priority_order.map((lane, idx) => (
                <span
                  key={lane}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[11px] ${
                    signal.activeLane === lane
                      ? 'border-accent/40 bg-accent/15 font-semibold text-accent'
                      : 'border-line/15 bg-recessed text-secondary'
                  }`}
                >
                  {idx + 1}. {LANE_SHORT[lane]} ({cycle.lanes[lane]?.green_s ?? 0}s)
                </span>
              ))
            ) : (
              <span className="text-muted">Run an ML cycle to compute lane priority</span>
            )}
          </div>
          <span className="font-mono tabular-nums text-secondary">
            {signal.mode === 'override'
              ? 'Cycle Paused (Override)'
              : `${signal.cycleElapsed}s / ${signal.cycleSeconds}s`}
          </span>
        </div>

        <div
          className="h-2 w-full overflow-hidden rounded-full bg-inset"
          role="progressbar"
          aria-label="Cycle progress"
          aria-valuemin={0}
          aria-valuemax={signal.cycleSeconds}
          aria-valuenow={signal.cycleElapsed}
        >
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              signal.mode === 'override' ? 'bg-signal-red' : 'bg-accent'
            }`}
            style={{ width: `${Math.round(signal.cycleProgress * 100)}%` }}
          />
        </div>

        {cycle && (
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-muted">
            <span>
              Yellow: {cycle.yellow_s}s · All-Red: {cycle.all_red_s}s
            </span>
            <span>
              Avg Confidence:{' '}
              <span className="tabular-nums text-secondary">
                {cycle.data_quality?.avg_detection_confidence != null
                  ? `${Math.round(cycle.data_quality.avg_detection_confidence * 100)}%`
                  : '—'}
              </span>
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
