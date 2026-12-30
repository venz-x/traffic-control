import {
  Activity,
  ArrowRight,
  Camera,
  CheckCircle2,
  Cpu,
  Database,
  Lock,
  Pause,
  Play,
  ShieldAlert,
  ShieldCheck,
  Sliders,
} from 'lucide-react';
import { DEFAULT_LED_SEGMENTS, computePcuComparator } from '../../lib/adminConfigV2';
import { getDashboardEntryRoute } from '../../lib/appRoutes';
import { DEMO_PCU_WEIGHTS, PIPELINE_STAGES } from '../../lib/landingPipeline';

const STAGE_BY_ID = Object.freeze(
  Object.fromEntries(PIPELINE_STAGES.map((stage) => [stage.id, stage]))
);

const PCU_DISPLAY_ORDER = Object.freeze([
  { key: 'bicycle', short: 'BIKE' },
  { key: 'motorcycle', short: 'MOTO' },
  { key: 'car', short: 'CAR' },
  { key: 'bus', short: 'BUS' },
  { key: 'truck', short: 'TRUCK' },
]);

const LED_INDICES_DESC = Object.freeze(
  Array.from({ length: DEFAULT_LED_SEGMENTS }, (_, idx) => DEFAULT_LED_SEGMENTS - idx)
);

const MATTE_TIER_CLASS = Object.freeze({
  low: 'hw-led-matte-low',
  mid: 'hw-led-matte-mid',
  high: 'hw-led-matte-high',
});

const PCU_COMPARATOR = Object.freeze(
  computePcuComparator(DEMO_PCU_WEIGHTS, DEFAULT_LED_SEGMENTS)
);

const AUDIT_PREVIEW_ROWS = Object.freeze([
  {
    time: '14:22:08',
    kind: 'OVERRIDE',
    detail: 'officer · HOLD SOUTH (Ambulance)',
    status: 'ACTIVE',
  },
  {
    time: '14:20:00',
    kind: 'CYCLE',
    detail: 'JUNC-01 · 35.0 PCU peak (North)',
    status: 'LOGGED',
  },
  {
    time: '14:15:00',
    kind: 'CONFIG',
    detail: 'admin · Zone polygon saved (East)',
    status: 'SYNCED',
  },
]);

const STACK_NODES = Object.freeze([
  { label: 'YOLO Vision', sub: '4-Lane Polygons' },
  { label: 'Python PCU & Timing Engine', sub: 'Deterministic Clamps' },
  { label: 'FastAPI + WebSockets', sub: 'Live Event Bus' },
  { label: 'PostgreSQL', sub: 'Cycles & Audit Log' },
  { label: 'React Control Deck', sub: 'V1 / V2 Operator UI' },
]);

function PortSocket({ label, position }) {
  const isTop = position === 'top';
  return (
    <div className="flex justify-center">
      <div
        className={`inline-flex items-center gap-2 border border-line/25 bg-hw-chassis px-3.5 py-1 ${
          isTop
            ? 'rounded-t-lg border-b-0'
            : 'rounded-b-lg border-t-0'
        }`}
      >
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 rounded-sm border border-line/30 bg-hw-oled"
        />
        <span className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-secondary">
          {label}
        </span>
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 rounded-sm border border-line/30 bg-hw-oled"
        />
      </div>
    </div>
  );
}

/* Stage 1 Left Flank: Chamfered Optical Sensor Rail */
function OpticalRailFlank() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none hidden sm:flex w-8 shrink-0 flex-col items-center justify-between rounded-l-xl border border-r-0 border-line/25 py-3 hw-optical-rail"
    >
      {/* Top recessed bumper */}
      <span className="h-2.5 w-3.5 rounded-sm border border-line/25 bg-hw-oled" />

      {/* Alignment notch + stepped matte lens housing */}
      <div className="flex flex-col items-center gap-2.5">
        <span className="h-1 w-4 rounded-full bg-hw-oled border border-line/20" />
        <div className="flex h-12 w-5 flex-col items-center justify-center rounded-l-md border border-r-0 border-line/30 bg-hw-keycap">
          <span className="flex h-4 w-4 items-center justify-center rounded-full border border-line/30 bg-hw-oled">
            <span className="h-1.5 w-1.5 rounded-full bg-accent/70" />
          </span>
        </div>
        <span className="h-1 w-4 rounded-full bg-hw-oled border border-line/20" />
      </div>

      {/* Bottom recessed bumper */}
      <span className="h-2.5 w-3.5 rounded-sm border border-line/25 bg-hw-oled" />
    </div>
  );
}

/* Stage 2 Right Flank: Tapered Mint-Tip Stub Antenna + Angled Shoulder + Latch Tab */
function AntennaLatchFlank() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none hidden sm:flex w-8 shrink-0 flex-col items-center justify-between"
    >
      {/* Upper-right tapered stub antenna with mint tip */}
      <div className="flex flex-col items-center">
        <span className="h-1.5 w-2 rounded-t-sm bg-accent/80" />
        <span className="hw-antenna-tapered h-5 w-3.5 border-x border-line/25" />
      </div>

      {/* Angled shoulder body + latch tab + twin subtle Mint/Amber bezel stripes */}
      <div className="flex flex-1 w-full flex-col items-center justify-between rounded-r-xl border border-l-0 border-line/25 bg-hw-chassis py-4">
        <div className="flex flex-col items-center gap-1">
          <span className="h-1 w-4 rounded-full bg-hw-trace-mint/70" />
          <span className="h-1 w-4 rounded-full bg-hw-trace-amber/70" />
        </div>

        <span className="hw-flank-latch-right h-12 w-4 rounded-r-md border border-l-0 border-line/25" />

        <span className="h-2 w-2 rounded-full hw-rack-rivet" />
      </div>
    </div>
  );
}

/* Stage 3 Left Flank: 3-Piece Ribbed Thumb-Wheel Cluster + Lower-Left Chamfer Bracket */
function ThumbwheelChamferFlank() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none hidden sm:flex w-8 shrink-0 flex-col items-end justify-between py-4"
    >
      <span className="hw-flank-tab h-7 w-4 rounded-l-md border border-r-0 border-line/25" />
      <span className="hw-thumbwheel-left h-16 w-5 rounded-l-md border border-r-0 border-line/30" />
      <span className="hw-flank-tab h-7 w-4 rounded-l-md border border-r-0 border-line/25" />

      {/* Lower-left chamfered corner bracket */}
      <svg
        viewBox="0 0 28 24"
        className="h-6 w-7 shrink-0"
      >
        <polygon
          points="8,0 28,0 28,24 14,24 8,18"
          fill="rgb(var(--hw-chassis))"
          stroke="rgb(var(--border-color) / 0.25)"
          strokeWidth="1"
        />
      </svg>
    </div>
  );
}

/* Stage 4 Right Flank: Slotted Industrial Heatsink Fin Rail */
function HeatsinkBracketFlank() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none hidden sm:flex w-8 shrink-0 flex-col items-center justify-between rounded-r-xl border border-l-0 border-line/25 bg-hw-chassis py-3"
    >
      <span className="h-2 w-2 rounded-full hw-rack-rivet" />
      <div className="hw-heatsink-fin my-2 w-4 flex-1 rounded-sm border border-line/25" />
      <span className="h-2 w-2 rounded-full hw-rack-rivet" />
    </div>
  );
}

/* Terminal Rack Bookend Ears (Echoing LandingNavbar 1U Rack Ears) */
function TerminalRackEar({ side }) {
  const isLeft = side === 'left';
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none hidden sm:flex w-8 shrink-0 flex-col items-center justify-between border border-line/25 py-5 hw-rack-ear ${
        isLeft
          ? 'rounded-l-xl border-r-hw-oled'
          : 'rounded-r-xl border-l-hw-oled'
      }`}
    >
      <span className="h-2 w-2 rounded-full hw-rack-rivet" />
      <div className="flex flex-col items-center gap-4">
        <span className="h-5 w-2 rounded-full border border-line/25 hw-rack-slot" />
        <span className="h-5 w-2 rounded-full border border-line/25 hw-rack-slot" />
      </div>
      <span className="h-2 w-2 rounded-full hw-rack-rivet" />
    </div>
  );
}

function StageShell({ stage, flank, children }) {
  const isLeft = stage.align === 'left';
  return (
    <article
      id={stage.anchorId || undefined}
      data-stage={stage.id}
      data-flank={stage.flankShape}
      className={`relative w-full lg:w-[68%] ${
        stage.anchorId ? 'scroll-mt-24' : ''
      } ${isLeft ? 'lg:mr-auto' : 'lg:ml-auto'}`}
    >
      <PortSocket label={stage.inPort} position="top" />

      <div className="flex items-stretch">
        {isLeft && flank}
        <div
          className={`hw-matte-panel min-w-0 flex-1 border border-line/25 p-5 sm:p-6 ${
            isLeft
              ? 'rounded-2xl sm:rounded-l-none'
              : 'rounded-2xl sm:rounded-r-none'
          }`}
        >
          {children}
        </div>
        {!isLeft && flank}
      </div>

      <PortSocket label={stage.outPort} position="bottom" />
    </article>
  );
}

/* Stage 1: CAM-01..04 // Vision & Waiting-Zone Ingestion */
export function StageVisionModule({ flowMode, onToggleFlowMode }) {
  const stage = STAGE_BY_ID.cam;
  const isLive = flowMode === 'live';

  return (
    <StageShell stage={stage} flank={<OpticalRailFlank />}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-line/15 pb-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-md border border-line/25 bg-hw-oled text-accent">
            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-accent">
              STAGE 01 · {stage.code}
            </p>
            <h2 className="text-sm font-semibold text-primary sm:text-[15px]">
              {stage.title}
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleFlowMode}
          aria-pressed={isLive}
          className="inline-flex items-center gap-1.5 rounded-md border border-line/25 bg-hw-oled px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-secondary transition hover:border-line/40 hover:text-primary"
        >
          {isLive ? (
            <Pause className="h-3 w-3 text-accent" aria-hidden="true" />
          ) : (
            <Play className="h-3 w-3 text-secondary" aria-hidden="true" />
          )}
          Flow: {isLive ? 'Live' : 'Static'}
        </button>
      </div>

      <div className="hw-matte-oled grid grid-cols-1 gap-4 rounded-xl border border-line/20 p-4 md:grid-cols-12">
        {/* Stylized 4-point normalized waiting-zone polygon SVG */}
        <div className="md:col-span-7">
          <div className="mb-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-muted">
            <span>WAITING ZONE POLYGON (0.0–1.0)</span>
            <span className="text-accent">3 IN-ZONE · 2 OUT</span>
          </div>
          <svg
            viewBox="0 0 360 165"
            role="img"
            aria-label="Normalized 4-point waiting zone polygon highlighting in-zone vehicles in green and outside traffic as out"
            className="w-full rounded-lg border border-line/15 bg-hw-oled"
          >
            {/* Subtle calibration grid */}
            <line x1="90" y1="0" x2="90" y2="165" stroke="rgb(var(--border-color) / 0.1)" strokeDasharray="3 3" />
            <line x1="180" y1="0" x2="180" y2="165" stroke="rgb(var(--border-color) / 0.1)" strokeDasharray="3 3" />
            <line x1="270" y1="0" x2="270" y2="165" stroke="rgb(var(--border-color) / 0.1)" strokeDasharray="3 3" />
            <line x1="0" y1="55" x2="360" y2="55" stroke="rgb(var(--border-color) / 0.1)" strokeDasharray="3 3" />
            <line x1="0" y1="110" x2="360" y2="110" stroke="rgb(var(--border-color) / 0.1)" strokeDasharray="3 3" />

            {/* 4-point normalized waiting polygon */}
            <polygon
              points="72,34 268,34 316,142 36,142"
              fill="rgb(var(--accent) / 0.08)"
              stroke="rgb(var(--accent) / 0.72)"
              strokeWidth="1.5"
            />

            {/* Vertex nodes & normalized coordinates */}
            {[
              { x: 72, y: 34, label: '0.20, 0.21', dx: -6, dy: -8 },
              { x: 268, y: 34, label: '0.74, 0.21', dx: -26, dy: -8 },
              { x: 316, y: 142, label: '0.88, 0.86', dx: -44, dy: 14 },
              { x: 36, y: 142, label: '0.10, 0.86', dx: -4, dy: 14 },
            ].map((pt) => (
              <g key={pt.label}>
                <circle cx={pt.x} cy={pt.y} r="3" fill="rgb(var(--accent))" />
                <text
                  x={pt.x + pt.dx}
                  y={pt.y + pt.dy}
                  fill="rgb(var(--text-muted))"
                  fontSize="8"
                  fontFamily="monospace"
                >
                  {pt.label}
                </text>
              </g>
            ))}

            {/* In-zone vehicles (green) */}
            <g>
              <rect x="108" y="62" width="44" height="24" rx="3" fill="rgb(var(--accent) / 0.18)" stroke="rgb(var(--accent))" strokeWidth="1.2" />
              <circle cx="130" cy="86" r="2.2" fill="rgb(var(--accent))" />
              <text x="112" y="77" fill="rgb(var(--text-primary))" fontSize="8.5" fontFamily="monospace">CAR</text>
            </g>
            <g>
              <rect x="172" y="54" width="66" height="32" rx="3" fill="rgb(var(--accent) / 0.18)" stroke="rgb(var(--accent))" strokeWidth="1.2" />
              <circle cx="205" cy="86" r="2.2" fill="rgb(var(--accent))" />
              <text x="178" y="73" fill="rgb(var(--text-primary))" fontSize="8.5" fontFamily="monospace">BUS</text>
            </g>
            <g>
              <rect x="148" y="102" width="38" height="20" rx="3" fill="rgb(var(--accent) / 0.18)" stroke="rgb(var(--accent))" strokeWidth="1.2" />
              <circle cx="167" cy="122" r="2.2" fill="rgb(var(--accent))" />
              <text x="152" y="115" fill="rgb(var(--text-primary))" fontSize="8.5" fontFamily="monospace">MOTO</text>
            </g>

            {/* Outside traffic marked (out) */}
            <g>
              <rect x="12" y="42" width="36" height="20" rx="3" fill="rgb(var(--hw-keycap) / 0.65)" stroke="rgb(var(--text-muted) / 0.6)" strokeDasharray="3 2" strokeWidth="1" />
              <text x="16" y="55" fill="rgb(var(--text-muted))" fontSize="8" fontFamily="monospace">(out)</text>
            </g>
            <g>
              <rect x="304" y="48" width="42" height="20" rx="3" fill="rgb(var(--hw-keycap) / 0.65)" stroke="rgb(var(--text-muted) / 0.6)" strokeDasharray="3 2" strokeWidth="1" />
              <text x="311" y="61" fill="rgb(var(--text-muted))" fontSize="8" fontFamily="monospace">(out)</text>
            </g>
          </svg>
        </div>

        {/* Crisp ingestion bullet telemetry */}
        <div className="flex flex-col justify-between space-y-3 md:col-span-5">
          <ul className="space-y-2.5 text-xs leading-relaxed text-secondary">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
              <span>
                <strong className="font-medium text-primary">4-lane time-window sampling</strong>{' '}
                averages per-class counts across each configured detection window.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
              <span>
                <strong className="font-medium text-primary">YOLO multi-class detection</strong>{' '}
                filters each vehicle box bottom-center against calibrated waiting zones.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
              <span>
                <strong className="font-medium text-primary">Live camera health monitoring</strong>{' '}
                tracks per-approach feed status to trigger safe fallback if any lane drops.
              </span>
            </li>
          </ul>

          <div className="flex items-center justify-between rounded-lg border border-line/15 bg-hw-chassis/70 px-3 py-2 font-mono text-[10px] uppercase tracking-wider text-muted">
            <span>FEEDS: N · S · E · W</span>
            <span className="text-signal-green-text">4/4 OK</span>
          </div>
        </div>
      </div>
    </StageShell>
  );
}

/* Stage 2: PCU-ENG // Weighted Congestion Scoring */
export function StagePcuModule() {
  const stage = STAGE_BY_ID.pcu;

  return (
    <StageShell stage={stage} flank={<AntennaLatchFlank />}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-line/15 pb-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-md border border-line/25 bg-hw-oled text-accent">
            <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-accent">
              STAGE 02 · {stage.code}
            </p>
            <h2 className="text-sm font-semibold text-primary sm:text-[15px]">
              {stage.title}
            </h2>
          </div>
        </div>

        <span className="rounded border border-line/20 bg-hw-oled px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-secondary">
          5-CH LED COMPARATOR
        </span>
      </div>

      <div className="hw-matte-oled space-y-4 rounded-xl border border-line/20 p-4">
        <p className="text-xs leading-relaxed text-secondary">
          Raw vehicle count treats a bicycle and a city bus identically even though
          heavy vehicles consume several times the queue length and discharge time.
          GreenWave AI converts every lane detection into weighted{' '}
          <span className="font-medium text-primary">Passenger Car Units (PCU)</span>{' '}
          before ranking intersection priority.
        </p>

        {/* 5-channel vertical segmented LED PCU comparator powered by computePcuComparator */}
        <div
          role="group"
          aria-label="5-channel PCU weight comparator"
          className="grid grid-cols-5 gap-2 rounded-lg border border-line/15 bg-hw-chassis/55 p-3"
        >
          {PCU_DISPLAY_ORDER.map(({ key, short }) => {
            const metric = PCU_COMPARATOR[key];
            const activeClass = MATTE_TIER_CLASS[metric.tier] || MATTE_TIER_CLASS.low;
            return (
              <div key={key} className="flex flex-col items-center gap-1.5">
                <div className="flex w-full max-w-[44px] flex-col gap-1 rounded border border-line/20 bg-hw-oled p-1.5">
                  {LED_INDICES_DESC.map((segIdx) => {
                    const isLit = segIdx <= metric.litSegments;
                    return (
                      <span
                        key={segIdx}
                        className={`h-1.5 w-full rounded-[2px] ${
                          isLit ? activeClass : 'hw-led-matte-off'
                        }`}
                      />
                    );
                  })}
                </div>
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-secondary">
                  {short}
                </span>
                <span className="font-mono text-[11px] font-semibold tabular-nums text-primary">
                  {metric.value.toFixed(1)}
                </span>
              </div>
            );
          })}
        </div>

        {/* Clear tabular PCU priority readout */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line/20 bg-hw-keycap/70 px-3.5 py-2.5 font-mono text-xs tabular-nums">
          <span className="text-secondary">
            <span className="text-primary">3 Cars</span> (3.0) +{' '}
            <span className="text-primary">1 Bus</span> (3.0) ={' '}
            <span className="font-semibold text-accent">6.0 PCU</span>
          </span>
          <span className="rounded border border-accent/35 bg-hw-oled px-2 py-0.5 text-[11px] font-semibold text-accent">
            → Priority #1
          </span>
        </div>
      </div>
    </StageShell>
  );
}

/* Stage 3: SIG-CORE // Adaptive Timing & Fail-Safe Clamps */
export function StageTimingModule() {
  const stage = STAGE_BY_ID.sig;

  return (
    <StageShell stage={stage} flank={<ThumbwheelChamferFlank />}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-line/15 pb-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-md border border-line/25 bg-hw-oled text-accent">
            <Sliders className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-accent">
              STAGE 03 · {stage.code}
            </p>
            <h2 className="text-sm font-semibold text-primary sm:text-[15px]">
              {stage.title}
            </h2>
          </div>
        </div>

        <span className="rounded border border-line/20 bg-hw-oled px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-secondary">
          DETERMINISTIC ENGINE
        </span>
      </div>

      <div className="hw-matte-oled space-y-4 rounded-xl border border-line/20 p-4">
        <div className="grid grid-cols-1 items-center gap-4 md:grid-cols-12">
          {/* Compact 4-way crossroad phase schematic */}
          <div className="flex justify-center md:col-span-5">
            <div
              aria-label="4-way crossroad phase schematic with South approach active green"
              className="grid h-[152px] w-[152px] grid-cols-3 grid-rows-3 gap-1 rounded-xl border border-line/20 bg-hw-chassis/50 p-2 font-mono text-[10px]"
            >
              <div className="col-start-2 row-start-1 flex flex-col items-center justify-center rounded border border-line/20 bg-hw-oled">
                <span className="font-semibold text-secondary">N</span>
                <span className="mt-0.5 h-1.5 w-1.5 rounded-full bg-signal-red" />
              </div>
              <div className="col-start-1 row-start-2 flex flex-col items-center justify-center rounded border border-line/20 bg-hw-oled">
                <span className="font-semibold text-secondary">W</span>
                <span className="mt-0.5 h-1.5 w-1.5 rounded-full bg-signal-red" />
              </div>
              <div className="col-start-2 row-start-2 flex flex-col items-center justify-center rounded border border-line/25 bg-hw-keycap text-center">
                <span className="text-[9px] text-muted">PHASE</span>
                <span className="font-semibold text-accent">S-GRN</span>
              </div>
              <div className="col-start-3 row-start-2 flex flex-col items-center justify-center rounded border border-line/20 bg-hw-oled">
                <span className="font-semibold text-secondary">E</span>
                <span className="mt-0.5 h-1.5 w-1.5 rounded-full bg-signal-red" />
              </div>
              <div className="col-start-2 row-start-3 flex flex-col items-center justify-center rounded border border-accent/50 bg-hw-oled">
                <span className="font-semibold text-primary">S</span>
                <span className="mt-0.5 h-1.5 w-1.5 rounded-full bg-signal-green" />
              </div>
            </div>
          </div>

          {/* Priority queue strip + safety guarantee badges */}
          <div className="space-y-3 md:col-span-7">
            <div className="rounded-lg border border-line/20 bg-hw-chassis/65 px-3 py-2.5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-muted">
                ADAPTIVE PRIORITY QUEUE
              </p>
              <p className="mt-1 font-mono text-xs font-medium tabular-nums text-primary">
                <span className="text-accent">1. S (24s)</span> · 2. N (18s) · 3. E (15s) · 4. W (15s)
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 rounded-lg border border-line/15 bg-hw-keycap/60 px-3 py-2 text-xs">
                <span className="font-medium text-primary">Green-Pool Bounds</span>
                <span className="font-mono text-[11px] text-secondary">
                  Cycle − Yellow − All-Red
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-lg border border-line/15 bg-hw-keycap/60 px-3 py-2 text-xs">
                <span className="font-medium text-primary">Min/Max Green Clamps</span>
                <span className="font-mono text-[11px] tabular-nums text-accent">
                  15s–120s
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-lg border border-line/15 bg-hw-keycap/60 px-3 py-2 text-xs">
                <span className="font-medium text-primary">
                  Automatic Camera-Failure Fallback
                </span>
                <span className="font-mono text-[11px] text-secondary">
                  Equal-Split Safe
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </StageShell>
  );
}

/* Stage 4: OPS-DECK // Human Override & Audit Trail */
export function StageOpsModule() {
  const stage = STAGE_BY_ID.ops;

  return (
    <StageShell stage={stage} flank={<HeatsinkBracketFlank />}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-line/15 pb-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-md border border-line/25 bg-hw-oled text-accent">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-accent">
              STAGE 04 · {stage.code}
            </p>
            <h2 className="text-sm font-semibold text-primary sm:text-[15px]">
              {stage.title}
            </h2>
          </div>
        </div>

        <span className="rounded border border-line/20 bg-hw-oled px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted">
          IO-PORT // 2X
        </span>
      </div>

      <div className="hw-matte-oled space-y-4 rounded-xl border border-line/20 p-4">
        {/* Split top micro-controls: Emergency Override Hold + Role-Based Access */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-signal-amber/35 bg-hw-chassis/70 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-signal-amber-text">
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                EMERGENCY OVERRIDE HOLD
              </span>
              <span className="h-1.5 w-1.5 rounded-full bg-signal-amber" />
            </div>
            <p className="mt-1.5 text-xs text-primary">
              Instant manual green hold for priority corridors with one-click release.
            </p>
          </div>

          <div className="rounded-lg border border-line/20 bg-hw-chassis/70 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-secondary">
                <Lock className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                ROLE-BASED ACCESS
              </span>
              <span className="font-mono text-[10px] text-muted">ARGON2 / JWT</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <span className="rounded border border-line/25 bg-hw-oled px-2 py-0.5 font-mono text-[10px] text-primary">
                Admin · Zone &amp; Timing Config
              </span>
              <span className="rounded border border-line/25 bg-hw-oled px-2 py-0.5 font-mono text-[10px] text-secondary">
                Officer · Cycles &amp; Override
              </span>
            </div>
          </div>
        </div>

        {/* Compact 3-row Cycle History & Override Audit Log preview backed by PostgreSQL */}
        <div className="overflow-hidden rounded-lg border border-line/15 bg-hw-chassis/55">
          <div className="flex items-center justify-between border-b border-line/15 bg-hw-keycap/70 px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-muted">
            <span className="inline-flex items-center gap-1.5">
              <Database className="h-3 w-3 text-secondary" aria-hidden="true" />
              CYCLE HISTORY &amp; OVERRIDE AUDIT LOG
            </span>
            <span>POSTGRESQL</span>
          </div>
          <div className="divide-y divide-line/15">
            {AUDIT_PREVIEW_ROWS.map((row) => (
              <div
                key={`${row.time}-${row.kind}`}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 font-mono text-[11px] tabular-nums"
              >
                <div className="flex items-center gap-2">
                  <span className="text-muted">{row.time}</span>
                  <span className="rounded border border-line/20 bg-hw-oled px-1.5 py-0.5 text-[10px] text-secondary">
                    {row.kind}
                  </span>
                  <span className="text-primary">{row.detail}</span>
                </div>
                <span className="text-[10px] uppercase tracking-wider text-accent">
                  {row.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </StageShell>
  );
}

/* Terminal Architecture Rack: SYS-BUS // Architecture & Launch */
export function TerminalArchitectureRack({ isAuthenticated, onNavigate }) {
  const handleLaunchClick = () => {
    const targetRoute = getDashboardEntryRoute(isAuthenticated);
    onNavigate(targetRoute, { fromDashboard: !isAuthenticated });
  };

  return (
    <section
      id="architecture"
      aria-labelledby="architecture-heading"
      className="scroll-mt-24 w-full"
    >
      <PortSocket label="IN-BUS" position="top" />

      <div className="flex items-stretch">
        <TerminalRackEar side="left" />

        <div className="hw-matte-panel min-w-0 flex-1 rounded-2xl sm:rounded-none border border-line/25 sm:border-x-0 p-5 sm:p-7 lg:p-8">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-line/15 pb-3.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-md border border-line/25 bg-hw-oled text-accent">
                <Activity className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-accent">
                  SYS-BUS // ARCHITECTURE &amp; LAUNCH
                </p>
                <h2
                  id="architecture-heading"
                  className="text-lg font-semibold tracking-tight text-primary sm:text-xl"
                >
                  End-to-End Deterministic Traffic Control Stack
                </h2>
              </div>
            </div>
            <span className="rounded border border-line/20 bg-hw-oled px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-secondary">
              1U TERMINAL RACK
            </span>
          </div>

          <div className="hw-matte-oled rounded-xl border border-line/20 p-4 sm:p-5">
            {/* Horizontal stack pipeline */}
            <ol className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
              {STACK_NODES.map((node, index) => (
                <li
                  key={node.label}
                  className="relative flex flex-col justify-between rounded-lg border border-line/20 bg-hw-chassis/75 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-semibold text-accent">
                      0{index + 1}
                    </span>
                    {index < STACK_NODES.length - 1 && (
                      <ArrowRight
                        className="hidden lg:block h-3.5 w-3.5 text-muted"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <div className="mt-2">
                    <p className="text-xs font-semibold text-primary">
                      {node.label}
                    </p>
                    <p className="mt-0.5 text-[11px] text-secondary">
                      {node.sub}
                    </p>
                  </div>
                </li>
              ))}
            </ol>

            {/* Operational summary + strict auth-gated CTA */}
            <div className="mt-5 flex flex-col items-start justify-between gap-4 border-t border-line/15 pt-5 sm:flex-row sm:items-center">
              <p className="max-w-2xl text-xs leading-relaxed text-secondary sm:text-[13px]">
                Every detection cycle flows through one canonical JSON contract—from
                waiting-zone inference and bounded PCU allocation to WebSocket telemetry
                and persistent PostgreSQL audit logs.
              </p>

              <button
                type="button"
                onClick={handleLaunchClick}
                className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-[13px] font-semibold text-accent-fg transition hover:bg-accent/90"
              >
                {isAuthenticated ? 'Enter Control Deck' : 'Sign In to Dashboard'}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        <TerminalRackEar side="right" />
      </div>
    </section>
  );
}
