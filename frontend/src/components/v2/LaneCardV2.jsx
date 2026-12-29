import { useEffect, useState } from 'react';
import { CameraOff } from 'lucide-react';
import { api } from '../../api/client';
import {
  DEFAULT_JUNCTION_ID,
  LANE_LABELS,
  VEHICLE_DISPLAY,
  VEHICLE_LABELS,
} from '../../constants/traffic';
import {
  CARD_V2_STATES,
  LANE_CHASSIS_IDS,
  LANE_MODULE_CODES,
  cycleDisplayMode,
  deriveLaneCardV2State,
  getClampDisplay,
} from '../../lib/laneCardV2';
import { sumVehicleCounts } from '../../lib/signalTimeline';

const DIAL_ANGLES = Object.freeze({
  STD: -45,
  PCU: 0,
  PHASE: 45,
});

function getTracePalette(cardState) {
  if (cardState === CARD_V2_STATES.ERROR) {
    return {
      wireA: 'rgb(var(--hw-trace-red) / 0.52)',
      wireB: 'rgb(var(--hw-trace-red) / 0.46)',
      wireC: 'rgb(var(--hw-trace-red) / 0.55)',
      pulseA: 'rgb(var(--hw-pulse-red))',
      pulseB: 'rgb(var(--hw-pulse-red))',
      pulseC: 'rgb(var(--hw-pulse-red))',
      glowA: 'pcb-glow-red',
      glowB: 'pcb-glow-red',
      glowC: 'pcb-glow-red',
      viaA: 'bg-hw-pulse-red shadow-[0_0_8px_rgb(var(--hw-trace-red)/0.9)]',
      viaB: 'bg-hw-pulse-red shadow-[0_0_8px_rgb(var(--hw-trace-red)/0.9)]',
      viaC: 'bg-hw-pulse-red shadow-[0_0_8px_rgb(var(--hw-trace-red)/0.9)]',
      pulseClass: 'pcb-trace-pulse-error',
    };
  }
  if (cardState === CARD_V2_STATES.OVERRIDE) {
    return {
      wireA: 'rgb(var(--hw-trace-amber) / 0.55)',
      wireB: 'rgb(var(--hw-trace-amber) / 0.5)',
      wireC: 'rgb(var(--hw-trace-amber) / 0.55)',
      pulseA: 'rgb(var(--hw-pulse-amber))',
      pulseB: 'rgb(var(--hw-pulse-amber))',
      pulseC: 'rgb(var(--hw-pulse-amber))',
      glowA: 'pcb-glow-amber',
      glowB: 'pcb-glow-amber',
      glowC: 'pcb-glow-amber',
      viaA: 'bg-hw-pulse-amber shadow-[0_0_8px_rgb(var(--hw-trace-amber)/0.95)]',
      viaB: 'bg-hw-pulse-amber shadow-[0_0_8px_rgb(var(--hw-trace-amber)/0.95)]',
      viaC: 'bg-hw-pulse-amber shadow-[0_0_8px_rgb(var(--hw-trace-amber)/0.95)]',
      pulseClass: 'pcb-trace-pulse-override',
    };
  }
  return {
    wireA: 'rgb(var(--hw-trace-mint) / 0.5)',
    wireB: 'rgb(var(--hw-trace-cyan) / 0.52)',
    wireC: 'rgb(var(--hw-trace-amber) / 0.52)',
    pulseA: 'rgb(var(--hw-pulse-mint))',
    pulseB: 'rgb(var(--hw-pulse-cyan))',
    pulseC: 'rgb(var(--hw-pulse-amber))',
    glowA: 'pcb-glow-mint',
    glowB: 'pcb-glow-cyan',
    glowC: 'pcb-glow-amber',
    viaA: 'bg-hw-pulse-mint shadow-[0_0_8px_rgb(var(--hw-trace-mint)/0.9)]',
    viaB: 'bg-hw-pulse-cyan shadow-[0_0_8px_rgb(var(--hw-trace-cyan)/0.9)]',
    viaC: 'bg-hw-pulse-amber shadow-[0_0_8px_rgb(var(--hw-trace-amber)/0.9)]',
    pulseClass: 'pcb-trace-pulse-normal',
  };
}

function TopBumperSkirt({ cardState, traceMode }) {
  const palette = getTracePalette(cardState);
  const showTraces = traceMode !== 'off';
  const animate = traceMode === 'live';

  return (
    <div
      aria-hidden="true"
      className="hw-skirt-top pointer-events-none absolute left-3 right-[56px] top-0 z-0 h-[34px] rounded-t-2xl border border-b-0 border-line/30"
    >
      {showTraces && (
        <>
          <svg
            viewBox="0 0 400 34"
            preserveAspectRatio="none"
            className="h-full w-full overflow-visible"
          >
            {/* Wire A: Left mint/state bus with 45-deg elbow inside exposed 26px zone */}
            <path
              d="M 28 32 L 28 11 L 116 11 L 132 22 L 194 22 L 194 32"
              fill="none"
              stroke={palette.wireA}
              strokeWidth="1.85"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
            {animate && (
              <path
                d="M 28 32 L 28 11 L 116 11 L 132 22 L 194 22 L 194 32"
                pathLength="100"
                fill="none"
                stroke={palette.pulseA}
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
                className={`pcb-trace-pulse ${palette.pulseClass} ${palette.glowA}`}
              />
            )}

            {/* Wire C: Center warm amber signal jumper */}
            <path
              d="M 164 32 L 164 13 L 222 13"
              fill="none"
              stroke={palette.wireC}
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
            {animate && (
              <path
                d="M 164 32 L 164 13 L 222 13"
                pathLength="100"
                fill="none"
                stroke={palette.pulseC}
                strokeWidth="2.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
                className={`pcb-trace-pulse ${palette.pulseClass} pcb-trace-delay-2 ${palette.glowC}`}
              />
            )}

            {/* Wire B: Right cyan/state bus */}
            <path
              d="M 252 10 L 364 10 L 364 32"
              fill="none"
              stroke={palette.wireB}
              strokeWidth="1.85"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
            {animate && (
              <path
                d="M 252 10 L 364 10 L 364 32"
                pathLength="100"
                fill="none"
                stroke={palette.pulseB}
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
                className={`pcb-trace-pulse ${palette.pulseClass} pcb-trace-delay-1 ${palette.glowB}`}
              />
            )}
          </svg>

          {/* Crisp circular solder via dots (CSS-positioned so circles never distort) */}
          <span
            className={`absolute h-[6px] w-[6px] -translate-x-1/2 -translate-y-1/2 rounded-full ${palette.viaA}`}
            style={{ left: '29%', top: '11px' }}
          />
          <span
            className={`absolute h-[6px] w-[6px] -translate-x-1/2 -translate-y-1/2 rounded-full ${palette.viaC}`}
            style={{ left: '55.5%', top: '13px' }}
          />
          <span
            className={`absolute h-[6.5px] w-[6.5px] -translate-x-1/2 -translate-y-1/2 rounded-full ${palette.viaB}`}
            style={{ left: '63%', top: '10px' }}
          />

          {/* Top-right amber/gold SMD contact pad */}
          <span
            className="absolute h-[4px] w-6 -translate-y-1/2 rounded-[1px] bg-hw-pad-gold/90 shadow-[0_0_6px_rgb(var(--hw-pad-gold)/0.45)]"
            style={{ right: '11%', top: '10px' }}
          />
        </>
      )}
    </div>
  );
}

function BottomBumperSkirt({ cardState, traceMode }) {
  const palette = getTracePalette(cardState);
  const showTraces = traceMode !== 'off';
  const animate = traceMode === 'live';

  return (
    <div
      aria-hidden="true"
      className="hw-skirt-bottom pointer-events-none absolute bottom-0 left-3 right-[56px] z-0 h-[34px] rounded-b-2xl border border-t-0 border-line/30"
    >
      {showTraces && (
        <>
          <svg
            viewBox="0 0 400 34"
            preserveAspectRatio="none"
            className="h-full w-full overflow-visible"
          >
            {/* Wire B: Main spanning lower cyan/state bus inside exposed y = 12..25 zone */}
            <path
              d="M 44 2 L 44 20 L 162 20 L 178 13 L 314 13 L 314 2"
              fill="none"
              stroke={palette.wireB}
              strokeWidth="1.85"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
            {animate && (
              <path
                d="M 44 2 L 44 20 L 162 20 L 178 13 L 314 13 L 314 2"
                pathLength="100"
                fill="none"
                stroke={palette.pulseB}
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
                className={`pcb-trace-pulse ${palette.pulseClass} pcb-trace-delay-1 ${palette.glowB}`}
              />
            )}

            {/* Wire C: Lower warm amber return bus */}
            <path
              d="M 220 24 L 336 24 L 348 16 L 348 2"
              fill="none"
              stroke={palette.wireC}
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
            {animate && (
              <path
                d="M 220 24 L 336 24 L 348 16 L 348 2"
                pathLength="100"
                fill="none"
                stroke={palette.pulseC}
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
                className={`pcb-trace-pulse ${palette.pulseClass} pcb-trace-delay-2 ${palette.glowC}`}
              />
            )}
          </svg>

          {/* Glowing solder via dot on lower amber trace */}
          <span
            className={`absolute h-[6px] w-[6px] -translate-x-1/2 -translate-y-1/2 rounded-full ${palette.viaC}`}
            style={{ left: '55%', top: '24px' }}
          />

          {/* Twin amber/gold SMD contact pads (bottom-left) */}
          <div className="absolute bottom-[6px] left-[6%] flex items-center gap-1.5">
            <span className="h-[4px] w-3.5 rounded-[1px] bg-hw-pad-gold/90 shadow-[0_0_5px_rgb(var(--hw-pad-gold)/0.4)]" />
            <span className="h-[4px] w-3.5 rounded-[1px] bg-hw-pad-gold/90 shadow-[0_0_5px_rgb(var(--hw-pad-gold)/0.4)]" />
          </div>

          {/* Crisp hollow circular via ring (bottom-right) */}
          <span
            className="absolute bottom-[6px] right-[5%] h-2.5 w-2.5 rounded-full border-[1.5px] border-line/60"
          />
        </>
      )}
    </div>
  );
}

export default function LaneCardV2({
  lane,
  laneData,
  cameraStatus,
  rank,
  snapshotVersion,
  hasCycle,
  activeOverride,
  signalState,
  isActiveLane,
  signalMode,
  phase,
  phaseRemaining,
  junctionId,
  traceMode = 'live',
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const [displayMode, setDisplayMode] = useState('STD');

  // Reset image fallback state whenever snapshotVersion or lane updates
  useEffect(() => {
    setImgFailed(false);
  }, [snapshotVersion, lane]);

  const cardState = deriveLaneCardV2State({ cameraStatus, activeOverride, lane });
  const isOverridden = Boolean(activeOverride?.active && activeOverride.lane === lane);
  const clampInfo = getClampDisplay(laneData?.clamped);
  const totalVehicles = sumVehicleCounts(laneData?.vehicle_counts);
  const snapshotUrl = api.getSnapshotUrl(lane, snapshotVersion);
  const showSnapshotImg = hasCycle && !imgFailed;
  const resolvedJunctionId = junctionId || DEFAULT_JUNCTION_ID;

  const camLabel =
    cameraStatus === 'error'
      ? 'CAM ERR'
      : cameraStatus === 'ok'
      ? 'CAM OK'
      : 'CAM IDLE';

  const chassisBorderClass =
    cardState === CARD_V2_STATES.ERROR
      ? 'border-signal-red/45'
      : cardState === CARD_V2_STATES.OVERRIDE
      ? 'border-signal-amber/55'
      : 'border-line/20';

  const dialAngle = DIAL_ANGLES[displayMode] ?? -45;
  const pcuFocus = displayMode === 'PCU';
  const phaseFocus = displayMode === 'PHASE';
  const stdFocus = displayMode === 'STD';

  const podIndicatorClass =
    signalState === 'green'
      ? 'bg-signal-green shadow-[0_0_8px_rgb(var(--signal-green)/0.7)]'
      : signalState === 'yellow'
      ? 'bg-signal-amber shadow-[0_0_8px_rgb(var(--signal-amber)/0.7)]'
      : 'bg-signal-off/70';

  const footerNote =
    cardState === CARD_V2_STATES.ERROR
      ? 'FEED FAULT'
      : isOverridden
      ? 'MANUAL HOLD'
      : clampInfo.isClamped
      ? clampInfo.label
      : null;

  return (
    <article
      aria-label={`${LANE_LABELS[lane]} Approach hardware telemetry module`}
      className="relative py-[26px]"
    >
      <TopBumperSkirt cardState={cardState} traceMode={traceMode} />
      <BottomBumperSkirt cardState={cardState} traceMode={traceMode} />

      {/* Inner chassis: strictly two direct flex children (main-body + 46px optical-pod) */}
      <div className="relative z-[1] flex w-full flex-row items-stretch">
        {/* 1. main-body: flex: 1 1 0%; min-width: 0; vertical stack of 5 full-width rows */}
        <div
          className={`flex min-w-0 flex-1 flex-col gap-3 rounded-2xl border p-3.5 sm:p-4 hw-chassis-surface transition-colors ${chassisBorderClass}`}
        >
          {/* Row 1: Header strip */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold tracking-tight text-primary sm:text-[15px]">
                {LANE_LABELS[lane]} Approach
              </h3>
              {rank != null && (
                <span className="rounded-md border border-line/20 bg-hw-oled px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-accent">
                  #{rank}
                </span>
              )}
              <span className="rounded border border-line/15 bg-hw-keycap/80 px-1.5 py-0.5 font-mono text-[10px] font-medium tracking-wider text-muted">
                {LANE_MODULE_CODES[lane]}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {clampInfo.isClamped && (
                <span className="rounded-full border border-signal-amber/45 bg-signal-amber/15 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-signal-amber-text">
                  {clampInfo.label}
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide ${
                  cameraStatus === 'error'
                    ? 'border-signal-red/45 bg-signal-red/15 text-signal-red-text'
                    : cameraStatus === 'ok'
                    ? 'border-line/20 bg-hw-oled text-primary'
                    : 'border-line/15 bg-hw-oled text-muted'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${
                    cameraStatus === 'error'
                      ? 'bg-signal-red signal-glow-red'
                      : cameraStatus === 'ok'
                      ? 'bg-signal-green signal-glow-green'
                      : 'bg-signal-off'
                  }`}
                />
                {camLabel}
              </span>
            </div>
          </div>

          {/* Row 2: 16:9 Snapshot monitor bezel */}
          <div className="rounded-xl border border-line/15 bg-hw-oled p-1 shadow-inner">
            <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-hw-oled">
              {showSnapshotImg ? (
                <img
                  src={snapshotUrl}
                  alt={`Annotated detection snapshot for ${LANE_LABELS[lane]} approach`}
                  loading="lazy"
                  onError={() => setImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="hw-no-signal-grid flex h-full w-full flex-col items-center justify-center gap-2 px-4 text-center">
                  <div className="flex items-center gap-2 rounded-md border border-line/20 bg-hw-keycap/80 px-2.5 py-1 font-mono text-[11px] font-semibold tracking-widest text-secondary">
                    <CameraOff className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                    NO SIGNAL / AWAITING CYCLE
                  </div>
                  <p className="font-mono text-[10px] tracking-wide text-muted">
                    {!hasCycle
                      ? 'Run an ML cycle to capture annotated frames'
                      : `Snapshot feed unavailable (${LANE_MODULE_CODES[lane]})`}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Row 3: Tactile control strip (read-only status keycaps + local 3-detent display dial) */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line/15 bg-hw-oled/85 px-2.5 py-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {/* Read-only clamp status keycap */}
              <span
                className={`inline-flex items-center rounded-md border px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-wide ${
                  clampInfo.isClamped
                    ? 'border-signal-amber/50 bg-signal-amber/15 text-signal-amber-text'
                    : 'border-line/20 bg-hw-keycap text-secondary'
                }`}
              >
                {clampInfo.label}
              </span>

              {/* Read-only camera status keycap */}
              <span
                className={`inline-flex items-center rounded-md border px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-wide ${
                  cameraStatus === 'error'
                    ? 'border-signal-red/50 bg-signal-red/15 text-signal-red-text'
                    : cameraStatus === 'ok'
                    ? 'border-line/20 bg-hw-keycap text-primary'
                    : 'border-line/15 bg-hw-keycap/60 text-muted'
                }`}
              >
                {camLabel}
              </span>

              {/* Read-only override HOLD indicator keycap */}
              <span
                className={`inline-flex items-center rounded-md border px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-wide ${
                  isOverridden
                    ? 'border-signal-amber/60 bg-signal-amber/20 text-signal-amber-text shadow-[0_0_10px_rgb(var(--signal-amber)/0.25)]'
                    : 'border-line/15 bg-hw-keycap/65 text-muted'
                }`}
              >
                HOLD
              </span>
            </div>

            <span className="hidden font-mono text-[10px] uppercase tracking-wider text-muted sm:inline">
              5S WIN · 2 FPS
            </span>

            {/* Local-only 3-detent rotary display dial (STD -> PCU -> PHASE -> STD) */}
            <button
              type="button"
              onClick={() => setDisplayMode((mode) => cycleDisplayMode(mode))}
              aria-label={`OLED telemetry display mode for ${LANE_LABELS[lane]} approach: ${displayMode}. Activate to cycle mode.`}
              title="Cycle local OLED emphasis (STD / PCU / PHASE)"
              className="group inline-flex items-center gap-2 rounded-lg border border-line/15 bg-hw-keycap/80 px-2 py-1 transition hover:border-info/45 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <span
                aria-hidden="true"
                className="hw-rotary-knob relative flex h-6 w-6 items-center justify-center rounded-full border border-line/25"
              >
                <span
                  className="block h-full w-full transition-transform duration-200"
                  style={{ transform: `rotate(${dialAngle}deg)` }}
                >
                  <span className="mx-auto mt-1 block h-2 w-0.5 rounded-full bg-info shadow-[0_0_6px_rgb(var(--info)/0.8)]" />
                </span>
              </span>
              <span className="min-w-[36px] text-left font-mono text-[11px] font-semibold tracking-wider text-info group-hover:text-primary">
                {displayMode}
              </span>
            </button>
          </div>

          {/* Row 4: Recessed OLED telemetry bay */}
          <div className="hw-oled-bay space-y-2.5 rounded-xl border border-line/15 p-2.5 sm:p-3">
            <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
              {/* PCU SCORE */}
              <div
                className={`min-w-0 rounded-lg border px-2 py-1.5 transition sm:px-2.5 sm:py-2 ${
                  pcuFocus
                    ? 'border-accent/65 bg-accent/10'
                    : phaseFocus
                    ? 'border-line/10 bg-hw-keycap/45 opacity-90'
                    : 'border-line/15 bg-hw-keycap/60'
                }`}
              >
                <span className="block truncate font-mono text-[9px] uppercase tracking-wider text-secondary/80 sm:text-[10px]">
                  PCU Score
                </span>
                <span className="mt-0.5 block font-mono text-[15px] font-bold leading-6 tabular-nums text-primary sm:text-[17px]">
                  {laneData ? laneData.pcu_score.toFixed(1) : '—'}
                </span>
              </div>

              {/* GREEN / PHASE */}
              <div
                className={`min-w-0 rounded-lg border px-2 py-1.5 transition sm:px-2.5 sm:py-2 ${
                  phaseFocus
                    ? 'border-signal-green/65 bg-signal-green/10'
                    : pcuFocus
                    ? 'border-line/10 bg-hw-keycap/45 opacity-90'
                    : 'border-line/15 bg-hw-keycap/60'
                }`}
              >
                <span className="block truncate font-mono text-[9px] uppercase tracking-wider text-secondary/80 sm:text-[10px]">
                  Green / Phase
                </span>
                <div className="mt-0.5 flex flex-wrap items-baseline gap-x-1">
                  <span className="font-mono text-[15px] font-bold leading-6 tabular-nums text-signal-green-text sm:text-[17px]">
                    {laneData ? `${laneData.green_s}s` : '—'}
                  </span>
                  {laneData && (
                    <span className="font-mono text-[10px] tabular-nums text-secondary sm:text-[11px]">
                      /{laneData.phase_total_s}s
                    </span>
                  )}
                </div>
                {phaseFocus && (
                  <span className="mt-0.5 block truncate font-mono text-[9px] uppercase tracking-wide text-secondary">
                    {isOverridden
                      ? 'LOCKED GREEN'
                      : signalMode === 'auto' && isActiveLane
                      ? `${phase.replace('_', ' ')} · ${phaseRemaining}s`
                      : signalState === 'red'
                      ? 'QUEUED RED'
                      : 'IDLE'}
                  </span>
                )}
              </div>

              {/* VEHICLES */}
              <div
                className={`min-w-0 rounded-lg border px-2 py-1.5 transition sm:px-2.5 sm:py-2 ${
                  stdFocus
                    ? 'border-info/60 bg-info/10'
                    : pcuFocus
                    ? 'border-info/45 bg-hw-keycap/65'
                    : 'border-line/10 bg-hw-keycap/45 opacity-90'
                }`}
              >
                <span className="block truncate font-mono text-[9px] uppercase tracking-wider text-secondary/80 sm:text-[10px]">
                  Vehicles
                </span>
                <span className="mt-0.5 block font-mono text-[15px] font-bold leading-6 tabular-nums text-info sm:text-[17px]">
                  {laneData ? totalVehicles : '—'}
                </span>
              </div>
            </div>

            {/* 5-class vehicle breakdown (responsive grid prevents overflow < sm) */}
            <div
              className={`grid grid-cols-3 gap-1.5 text-center transition sm:grid-cols-5 ${
                phaseFocus ? 'opacity-65' : 'opacity-100'
              }`}
            >
              {VEHICLE_LABELS.map((label) => {
                const count = laneData ? laneData.vehicle_counts?.[label] ?? 0 : null;
                const hasCount = count !== null && count > 0;
                return (
                  <div
                    key={label}
                    className={`min-w-0 rounded-md border px-1.5 py-1.5 ${
                      pcuFocus && hasCount
                        ? 'border-accent/45 bg-accent/10'
                        : 'border-line/15 bg-hw-keycap/50'
                    }`}
                  >
                    <span className="block truncate font-mono text-[9px] uppercase tracking-wider text-muted sm:text-[10px]">
                      {VEHICLE_DISPLAY[label].short}
                    </span>
                    <span
                      className={`mt-0.5 block font-mono text-xs font-semibold tabular-nums ${
                        hasCount ? 'text-primary' : 'text-muted'
                      }`}
                    >
                      {count !== null ? count : '—'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Row 5: Footer micro-strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 font-mono text-[10px] text-muted">
            <div className="flex flex-wrap items-center gap-2">
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${
                  cardState === CARD_V2_STATES.ERROR
                    ? 'bg-signal-red'
                    : cardState === CARD_V2_STATES.OVERRIDE
                    ? 'bg-signal-amber'
                    : 'bg-signal-green'
                }`}
              />
              {/* Minimal 5-pin decorative debug header */}
              <span
                aria-hidden="true"
                className="inline-flex items-center gap-0.5 rounded border border-line/20 bg-hw-oled px-1 py-0.5"
              >
                {[0, 1, 2, 3, 4].map((pin) => (
                  <span key={pin} className="h-1.5 w-0.5 rounded-[1px] bg-secondary/70" />
                ))}
              </span>
              <span className="tracking-wider">DBG-5P</span>
              <span className="font-semibold text-secondary">{LANE_CHASSIS_IDS[lane]}</span>
              {footerNote && (
                <span className="text-signal-amber-text/90">· {footerNote}</span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <span aria-hidden="true" className="inline-flex items-center gap-1">
                <span className="h-1 w-2 rounded-full bg-hw-trace-mint/80" />
                <span className="h-1 w-2 rounded-full bg-hw-trace-amber/80" />
              </span>
              <span className="tracking-wider">
                5S WIN · 2 FPS · {resolvedJunctionId}
              </span>
            </div>
          </div>
        </div>

        {/* 2. optical-pod: flex: 0 0 46px; protruding right-side rail */}
        <aside
          aria-label={`${LANE_LABELS[lane]} live traffic signal pod`}
          className="flex flex-[0_0_46px] flex-col items-start justify-between py-2.5 select-none"
        >
          {/* Upper protruding optical bezel + 3-LED live vertical signal */}
          <div className="hw-pod-surface flex w-full flex-col items-center gap-2.5 rounded-r-xl border border-l-0 border-line/20 px-1.5 py-2.5">
            {/* Decorative optical lens ring */}
            <div
              aria-hidden="true"
              className="flex h-6 w-6 items-center justify-center rounded-full border border-info/40 bg-hw-oled p-0.5"
            >
              <span className="hw-lens-optic block h-full w-full rounded-full" />
            </div>

            {/* Live 3-LED vertical traffic signal synchronized to computeSignalState() */}
            <div
              role="status"
              aria-label={`${LANE_LABELS[lane]} signal: ${signalState}`}
              className="flex flex-col items-center gap-1.5 rounded-full border border-line/15 bg-hw-oled px-1.5 py-2 shadow-inner"
            >
              <span
                className={`h-2.5 w-2.5 rounded-full transition ${
                  signalState === 'red'
                    ? 'bg-signal-red signal-glow-red'
                    : 'bg-signal-off/70'
                }`}
              />
              <span
                className={`h-2.5 w-2.5 rounded-full transition ${
                  signalState === 'yellow'
                    ? 'bg-signal-amber signal-glow-amber'
                    : 'bg-signal-off/70'
                }`}
              />
              <span
                className={`h-2.5 w-2.5 rounded-full transition ${
                  signalState === 'green'
                    ? 'bg-signal-green signal-glow-green'
                    : 'bg-signal-off/70'
                }`}
              />
            </div>

            {/* Lower status pip mirroring reference optical pod */}
            <div
              aria-hidden="true"
              className="flex h-5 w-4 items-center justify-center rounded border border-line/15 bg-hw-oled p-0.5"
            >
              <span className={`block h-2 w-2.5 rounded-[2px] transition ${podIndicatorClass}`} />
            </div>
          </div>

          {/* Lower tactile knurled thumb-wheel rail detail */}
          <div
            aria-hidden="true"
            className="hw-knurl-rail mb-4 h-12 w-2.5 rounded-r border border-l-0 border-line/20 opacity-85"
          />
        </aside>
      </div>
    </article>
  );
}
