import { useEffect, useId, useMemo, useState } from 'react';
import { Clock, Compass, ShieldAlert } from 'lucide-react';
import { LANE_LABELS, LANE_SHORT, LANES } from '../../constants/traffic';
import {
  RADAR_GEOMETRY,
  RADAR_MODES,
  computeCycleProgressPercent,
  deriveRadarBlips,
  toggleRadarMode,
} from '../../lib/intersectionV2';
import { computeSignalState, sumCyclePcu } from '../../lib/signalTimeline';
import { useTrafficStore } from '../../store/useTrafficStore';

const RADAR_MODE_LABELS = Object.freeze({
  live: 'Live',
  static: 'Static',
});

const LANE_GRID_CELLS = Object.freeze({
  north: 'col-start-2 row-start-1',
  west: 'col-start-1 row-start-2',
  east: 'col-start-3 row-start-2',
  south: 'col-start-2 row-start-3',
});

const BLIP_STYLES = Object.freeze({
  active: {
    core: 'rgb(var(--hw-trace-mint))',
    halo: 'rgb(var(--hw-trace-mint) / 0.28)',
    coreRadius: 4.5,
    haloRadius: 9,
  },
  amber: {
    core: 'rgb(var(--hw-trace-amber))',
    halo: 'rgb(var(--hw-trace-amber) / 0.26)',
    coreRadius: 4.2,
    haloRadius: 8.5,
  },
  cyan: {
    core: 'rgb(var(--hw-trace-cyan))',
    halo: 'rgb(var(--hw-trace-cyan) / 0.24)',
    coreRadius: 3.8,
    haloRadius: 7.5,
  },
  idle: {
    core: 'rgb(var(--text-muted) / 0.5)',
    halo: 'rgb(var(--text-muted) / 0.14)',
    coreRadius: 3,
    haloRadius: 5.5,
  },
});

const TIMER_PARTICLES = Object.freeze([
  { id: 'p1', top: '50%', sizeClass: 'h-[3px] w-[3px]', delay: '0s', duration: '1.9s' },
  { id: 'p2', top: '34%', sizeClass: 'h-[2px] w-[2px]', delay: '-0.45s', duration: '2.3s' },
  { id: 'p3', top: '68%', sizeClass: 'h-[2.5px] w-[2.5px]', delay: '-0.9s', duration: '2.1s' },
  { id: 'p4', top: '44%', sizeClass: 'h-[3px] w-[3px]', delay: '-1.3s', duration: '2.5s' },
  { id: 'p5', top: '62%', sizeClass: 'h-[2px] w-[2px]', delay: '-1.7s', duration: '1.8s' },
  { id: 'p6', top: '50%', sizeClass: 'h-[2.5px] w-[2.5px]', delay: '-2.05s', duration: '2.4s' },
]);

function getInitialRadarMode() {
  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return 'static';
  }
  return 'live';
}

function SignalHeadV2({ state, orientation = 'vertical' }) {
  const isVertical = orientation === 'vertical';
  return (
    <div
      className={`inline-flex ${
        isVertical ? 'flex-col' : 'flex-row'
      } items-center gap-1.5 rounded-lg border border-line/20 bg-hw-oled p-1.5 shadow-inner`}
      aria-label={`Signal ${state}`}
    >
      <span
        className={`h-2.5 w-2.5 rounded-full transition sm:h-3 sm:w-3 ${
          state === 'red' ? 'bg-signal-red signal-glow-red' : 'bg-signal-off'
        }`}
      />
      <span
        className={`h-2.5 w-2.5 rounded-full transition sm:h-3 sm:w-3 ${
          state === 'yellow' ? 'bg-signal-amber signal-glow-amber' : 'bg-signal-off'
        }`}
      />
      <span
        className={`h-2.5 w-2.5 rounded-full transition sm:h-3 sm:w-3 ${
          state === 'green' ? 'bg-signal-green signal-glow-green' : 'bg-signal-off'
        }`}
      />
    </div>
  );
}

function ApproachPodV2({ lane, signalState, laneData, isActive }) {
  const stateClasses =
    signalState === 'green'
      ? 'border-signal-green/55 bg-signal-green/10 text-signal-green-text shadow-[0_0_18px_rgb(var(--signal-green)/0.16)]'
      : signalState === 'yellow'
      ? 'border-signal-amber/50 bg-signal-amber/10 text-signal-amber-text shadow-[0_0_16px_rgb(var(--signal-amber)/0.14)]'
      : signalState === 'red'
      ? 'border-signal-red/35 bg-hw-keycap/75 text-secondary'
      : 'border-line/15 bg-hw-keycap/55 text-muted';

  return (
    <div
      className={`flex flex-col items-center gap-1.5 rounded-xl border px-2 py-2 text-center transition sm:px-3 sm:py-2.5 ${stateClasses} ${
        isActive ? 'ring-1 ring-accent/45' : ''
      }`}
    >
      <span className="font-mono text-[11px] font-bold tracking-wider">
        {LANE_LABELS[lane].toUpperCase()}
      </span>
      <SignalHeadV2
        state={signalState}
        orientation={lane === 'east' || lane === 'west' ? 'horizontal' : 'vertical'}
      />
      <div className="whitespace-nowrap font-mono text-[10px] tabular-nums text-secondary sm:text-[11px]">
        {laneData ? `${laneData.green_s}s G · ${laneData.pcu_score.toFixed(1)} PCU` : 'No data'}
      </div>
    </div>
  );
}

export default function IntersectionVisualizerV2() {
  const cycle = useTrafficStore((s) => s.cycle);
  const cycleReceivedAt = useTrafficStore((s) => s.cycleReceivedAt);
  const activeOverride = useTrafficStore((s) => s.activeOverride);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [radarMode, setRadarMode] = useState(getInitialRadarMode);
  const sweepGradientId = useId();

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const elapsedSeconds = cycleReceivedAt
    ? Math.max(0, Math.floor((nowMs - cycleReceivedAt) / 1000))
    : 0;
  const signal = computeSignalState(cycle, activeOverride, elapsedSeconds);

  const radarBlips = useMemo(
    () => deriveRadarBlips({ cycle, signalState: signal, activeOverride }),
    [cycle, signal, activeOverride]
  );

  const totalPcu = useMemo(() => sumCyclePcu(cycle), [cycle]);

  const progressPercent =
    signal.mode === 'override'
      ? 100
      : computeCycleProgressPercent(signal.cycleElapsed, signal.cycleSeconds);

  const isLiveMotion = radarMode === 'live';
  const showTimerParticles = isLiveMotion && signal.mode === 'auto' && progressPercent > 0;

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
          text: 'YELLOW PHASE',
          classes: 'border-signal-amber/45 bg-signal-amber/15 text-signal-amber-text',
        }
      : signal.phase === 'all_red'
      ? {
          text: 'ALL-RED',
          classes: 'border-signal-red/45 bg-signal-red/15 text-signal-red-text',
        }
      : {
          text: 'AWAITING CYCLE',
          classes: 'border-line/20 bg-hw-oled text-muted',
        };

  const centerPhaseColorClass =
    signal.phase === 'green'
      ? 'text-signal-green-text'
      : signal.phase === 'yellow'
      ? 'text-signal-amber-text'
      : signal.phase === 'all_red'
      ? 'text-signal-red-text'
      : 'text-secondary';

  const { size, center, outerRadius, midRadius, innerRadius } = RADAR_GEOMETRY;

  return (
    <section aria-label="Live 4-Way Intersection Visualizer" className="relative">
      {/* Left-flank decorative 3-piece hardware knob cluster (hidden below sm) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-full top-[76px] z-0 -mr-[1px] hidden flex-col items-end gap-3 sm:flex"
      >
        <span className="hw-flank-tab block h-5 w-[9px] rounded-l-md border border-r-0 border-line/25" />
        <span className="hw-thumbwheel-left block h-14 w-[14px] rounded-l-md border border-r-0 border-line/30" />
        <span className="hw-flank-tab block h-5 w-[9px] rounded-l-md border border-r-0 border-line/25" />
      </div>

      {/* Right-flank slim decorative slate latch tab (8px protrusion inside gap-6 gutter) */}
      <div
        aria-hidden="true"
        className="hw-flank-latch-right pointer-events-none absolute left-full top-[104px] z-0 -ml-[1px] hidden h-14 w-[8px] rounded-r-md border border-l-0 border-line/25 sm:block"
      />

      {/* Unified machined hardware chassis */}
      <div className="hw-chassis-surface relative z-[1] rounded-2xl border border-line/20 p-4 sm:p-5">
        {/* Top Header Strip */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-line/15 pb-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <span
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-accent/35 bg-hw-oled shadow-[0_0_12px_rgb(var(--hw-trace-mint)/0.2)]"
            >
              <Compass className="h-4 w-4 text-accent" />
            </span>
            <div className="min-w-0">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-widest text-muted">
                INT-MK4 // SIGNAL &amp; RADAR DECK
              </div>
              <h2 className="truncate text-sm font-semibold tracking-tight text-primary">
                Live 4-Way Intersection Signal State
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Local Radar Live / Static segmented toggle */}
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-[11px] text-muted">Radar:</span>
              <div
                role="group"
                aria-label="Radar animation mode"
                className="inline-flex items-center rounded-lg border border-line/20 bg-hw-oled/90 p-0.5"
              >
                {RADAR_MODES.map((mode) => {
                  const active = radarMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        if (!active) {
                          setRadarMode((current) => toggleRadarMode(current));
                        }
                      }}
                      className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${
                        active
                          ? 'bg-hw-keycap text-primary shadow-sm'
                          : 'text-muted hover:text-secondary'
                      }`}
                    >
                      {RADAR_MODE_LABELS[mode]}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live phase status pill */}
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${phaseBadge.classes}`}
            >
              {signal.mode === 'override' && (
                <ShieldAlert className="h-3 w-3 shrink-0" aria-hidden="true" />
              )}
              {phaseBadge.text}
            </span>
          </div>
        </div>

        {/* Dual OLED Bays — side-by-side at xl+ to prevent crossroad cramping inside lg:col-span-8 */}
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.38fr_1fr]">
          {/* Left OLED Bay — 4-Way Intersection Signal Box */}
          <div className="hw-oled-bay flex min-w-0 items-center justify-center rounded-xl border border-line/15 bg-hw-oled p-3.5 sm:p-4">
            <div className="relative grid w-full max-w-[460px] grid-cols-3 grid-rows-3 items-center justify-items-center gap-2.5 sm:gap-3">
              {/* Road axis bands */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-2 left-1/2 w-20 -translate-x-1/2 border-x border-dashed border-line/15 bg-hw-keycap/30"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-2 top-1/2 h-20 -translate-y-1/2 border-y border-dashed border-line/15 bg-hw-keycap/30"
              />

              {/* 4 Canonical Directional Approach Pods */}
              {LANES.map((lane) => (
                <div key={lane} className={`relative z-10 ${LANE_GRID_CELLS[lane]}`}>
                  <ApproachPodV2
                    lane={lane}
                    signalState={signal.laneStates[lane]}
                    laneData={cycle?.lanes?.[lane]}
                    isActive={signal.activeLane === lane}
                  />
                </div>
              ))}

              {/* Center Countdown Hub */}
              <div className="relative z-10 col-start-2 row-start-2 flex h-24 w-24 flex-col items-center justify-center rounded-2xl border border-line/25 bg-hw-chassis-elevated/90 p-2 text-center shadow-lg sm:h-28 sm:w-28">
                {signal.mode === 'override' ? (
                  <>
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-signal-red-text">
                      HOLD
                    </span>
                    <span className="mt-0.5 font-mono text-lg font-bold text-signal-green-text sm:text-xl">
                      {LANE_LABELS[signal.activeLane]?.toUpperCase()}
                    </span>
                    <span className="mt-0.5 text-[10px] text-muted">Manual Lock</span>
                  </>
                ) : signal.mode === 'auto' ? (
                  <>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-secondary">
                      {LANE_LABELS[signal.activeLane]?.toUpperCase()}
                    </span>
                    <span className="font-mono text-2xl font-bold tabular-nums leading-tight text-primary sm:text-3xl">
                      {signal.phaseRemaining}s
                    </span>
                    <span
                      className={`font-mono text-[10px] font-semibold uppercase tracking-wider ${centerPhaseColorClass}`}
                    >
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
            </div>
          </div>

          {/* Right OLED Bay — Live Radar Scanner (SCAN-MK4 Style) */}
          <div className="hw-oled-bay flex min-w-0 flex-col justify-between rounded-xl border border-line/15 bg-hw-oled p-3.5 sm:p-4">
            {/* Radar top micro-bar */}
            <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-widest">
              <span className="font-semibold text-muted">RADAR // 4-WAY</span>
              <span className={isLiveMotion ? 'font-semibold text-accent' : 'text-secondary'}>
                SWEEP: {isLiveMotion ? 'LIVE' : 'STATIC'}
              </span>
            </div>

            {/* Centered square SVG radar scope */}
            <div className="relative mx-auto my-2 aspect-square w-full max-w-[232px]">
              {/* Static scope grid, concentric rings & cardinal labels */}
              <svg
                viewBox={`0 0 ${size} ${size}`}
                role="img"
                aria-label="4-way intersection traffic radar scope"
                className="h-full w-full"
              >
                {/* Crosshair axes */}
                <line
                  x1={center}
                  y1={center - outerRadius}
                  x2={center}
                  y2={center + outerRadius}
                  stroke="rgb(var(--border-color) / 0.14)"
                  strokeWidth="1"
                />
                <line
                  x1={center - outerRadius}
                  y1={center}
                  x2={center + outerRadius}
                  y2={center}
                  stroke="rgb(var(--border-color) / 0.14)"
                  strokeWidth="1"
                />

                {/* Concentric rings: solid outer, dashed mid, solid inner */}
                <circle
                  cx={center}
                  cy={center}
                  r={outerRadius}
                  fill="none"
                  stroke="rgb(var(--border-color) / 0.25)"
                  strokeWidth="1"
                />
                <circle
                  cx={center}
                  cy={center}
                  r={midRadius}
                  fill="none"
                  stroke="rgb(var(--border-color) / 0.18)"
                  strokeWidth="1"
                  strokeDasharray="3 4"
                />
                <circle
                  cx={center}
                  cy={center}
                  r={innerRadius}
                  fill="none"
                  stroke="rgb(var(--border-color) / 0.22)"
                  strokeWidth="1"
                />

                {/* Cardinal micro-labels */}
                <text
                  x={center}
                  y={16}
                  textAnchor="middle"
                  fill={
                    signal.activeLane === 'north'
                      ? 'rgb(var(--accent))'
                      : 'rgb(var(--text-muted))'
                  }
                  fontSize="10"
                  fontFamily="monospace"
                  fontWeight="600"
                >
                  N
                </text>
                <text
                  x={center}
                  y={211}
                  textAnchor="middle"
                  fill={
                    signal.activeLane === 'south'
                      ? 'rgb(var(--accent))'
                      : 'rgb(var(--text-muted))'
                  }
                  fontSize="10"
                  fontFamily="monospace"
                  fontWeight="600"
                >
                  S
                </text>
                <text
                  x={15}
                  y={center + 3.5}
                  textAnchor="middle"
                  fill={
                    signal.activeLane === 'west'
                      ? 'rgb(var(--accent))'
                      : 'rgb(var(--text-muted))'
                  }
                  fontSize="10"
                  fontFamily="monospace"
                  fontWeight="600"
                >
                  W
                </text>
                <text
                  x={205}
                  y={center + 3.5}
                  textAnchor="middle"
                  fill={
                    signal.activeLane === 'east'
                      ? 'rgb(var(--accent))'
                      : 'rgb(var(--text-muted))'
                  }
                  fontSize="10"
                  fontFamily="monospace"
                  fontWeight="600"
                >
                  E
                </text>
              </svg>

              {/* Overlaid rotating square SVG sweep — pivots strictly on center (110, 110) */}
              <svg
                viewBox={`0 0 ${size} ${size}`}
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 h-full w-full ${
                  isLiveMotion ? 'hw-radar-sweep' : 'hw-radar-sweep-static'
                }`}
              >
                <defs>
                  <linearGradient
                    id={sweepGradientId}
                    x1="169.4"
                    y1="50.6"
                    x2="110"
                    y2="26"
                    gradientUnits="userSpaceOnUse"
                  >
                    <stop offset="0%" stopColor="rgb(var(--hw-trace-mint))" stopOpacity="0.34" />
                    <stop offset="100%" stopColor="rgb(var(--hw-trace-mint))" stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                <path
                  d="M 110 110 L 110 26 A 84 84 0 0 1 169.4 50.6 Z"
                  fill={`url(#${sweepGradientId})`}
                />
                <line
                  x1={center}
                  y1={center}
                  x2={169.4}
                  y2={50.6}
                  stroke="rgb(var(--hw-trace-mint) / 0.72)"
                  strokeWidth="1.25"
                />
              </svg>

              {/* Top static SVG layer for deterministic directional blips & center pivot */}
              <svg
                viewBox={`0 0 ${size} ${size}`}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                {radarBlips.map((blip) => {
                  const style = BLIP_STYLES[blip.tone] ?? BLIP_STYLES.idle;
                  return (
                    <g key={blip.lane}>
                      <circle
                        cx={blip.x}
                        cy={blip.y}
                        r={style.haloRadius}
                        fill={style.halo}
                      />
                      <circle
                        cx={blip.x}
                        cy={blip.y}
                        r={style.coreRadius}
                        fill={style.core}
                      />
                    </g>
                  );
                })}

                {/* Center pivot dot */}
                <circle
                  cx={center}
                  cy={center}
                  r={7.5}
                  fill="rgb(var(--text-primary) / 0.14)"
                />
                <circle
                  cx={center}
                  cy={center}
                  r={4}
                  fill="rgb(var(--text-primary))"
                />
              </svg>
            </div>

            {/* Radar bottom micro-stencil */}
            <div className="space-y-1 border-t border-line/10 pt-2 font-mono text-[10px] uppercase tracking-wider">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-secondary">
                  {signal.activeLane
                    ? `LOCK: ${LANE_LABELS[signal.activeLane].toUpperCase()}`
                    : 'LOCK: STANDBY'}
                </span>
                <span className="tabular-nums text-secondary">
                  TOTAL: {totalPcu.toFixed(1)} PCU
                </span>
              </div>
              <div className="text-muted">SCAN-MK4 · 4-QUAD TELEMETRY</div>
            </div>
          </div>
        </div>

        {/* Bottom Priority Queue & Particle Cycle Progress Timer Bar */}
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
                        ? 'border-accent/45 bg-accent/15 font-semibold text-accent'
                        : 'border-line/15 bg-hw-keycap text-secondary'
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

          {/* Progress track with exact accent green fill + GPU particle effect */}
          <div
            className="h-2.5 w-full overflow-hidden rounded-full border border-line/15 bg-hw-oled shadow-inner"
            role="progressbar"
            aria-label="Cycle progress"
            aria-valuemin={0}
            aria-valuemax={signal.cycleSeconds}
            aria-valuenow={signal.cycleElapsed}
          >
            <div
              className={`hw-timer-fill relative h-full overflow-hidden rounded-full transition-all duration-500 ${
                signal.mode === 'override' ? 'bg-signal-red' : 'bg-accent'
              }`}
              style={{ width: `${progressPercent}%` }}
            >
              {showTimerParticles && (
                <>
                  {TIMER_PARTICLES.map((particle) => (
                    <span
                      key={particle.id}
                      aria-hidden="true"
                      className={`hw-timer-particle pointer-events-none absolute left-0 rounded-full ${particle.sizeClass}`}
                      style={{
                        top: particle.top,
                        animationDelay: particle.delay,
                        animationDuration: particle.duration,
                      }}
                    />
                  ))}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute right-0 top-1/2 h-2.5 w-3 -translate-y-1/2 rounded-full bg-hw-pulse-mint/85 blur-[2px]"
                  />
                </>
              )}
            </div>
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
      </div>
    </section>
  );
}
