import { ArrowDown, ArrowRight, Cpu, Layers, ShieldCheck, Sliders } from 'lucide-react';
import { getDashboardEntryRoute } from '../../lib/appRoutes';

const PIPELINE_STAGES = Object.freeze([
  {
    code: '01',
    title: 'Vision Zones',
    detail: 'Calibrated 4-approach YOLO polygons',
    Icon: Layers,
  },
  {
    code: '02',
    title: 'PCU Weighting',
    detail: 'Weighted congestion across 5 vehicle classes',
    Icon: Cpu,
  },
  {
    code: '03',
    title: 'Clamped Timing',
    detail: 'Deterministic green-pool bounds & adaptive allocation',
    Icon: Sliders,
  },
  {
    code: '04',
    title: 'Operator Override',
    detail: 'Role-gated manual green hold & audit trail',
    Icon: ShieldCheck,
  },
]);

const TELEMETRY_METRICS = Object.freeze([
  { value: '4 Lanes', label: 'N · S · E · W Approaches' },
  { value: '5 Vehicle Classes', label: 'Weighted PCU Scoring' },
  { value: '15s–120s Bounds', label: 'Min / Max Green Clamps' },
  { value: 'WS Live Sync', label: 'Real-Time Control Deck' },
]);

export default function LandingHero({
  isAuthenticated,
  onNavigate,
  onNavigateAnchor,
}) {
  const handleOpenDashboard = () => {
    const targetRoute = getDashboardEntryRoute(isAuthenticated);
    onNavigate(targetRoute, { fromDashboard: !isAuthenticated });
  };

  const handleTracePipeline = () => {
    onNavigateAnchor('pipeline');
  };

  return (
    <section
      aria-labelledby="hero-heading"
      className="mx-auto max-w-[1360px] px-3 pt-8 sm:px-4 sm:pt-12 lg:px-6 lg:pt-14"
    >
      <div className="hw-matte-panel relative rounded-2xl border border-line/25 p-6 sm:p-8 lg:p-10">
        {/* Top hardware rail metadata */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2 border-b border-line/15 pb-4">
          <div className="inline-flex items-center gap-2 rounded-md border border-line/25 bg-hw-oled px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-secondary">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-accent"
            />
            GW-CORE // ADAPTIVE INTERSECTION CONTROL
          </div>
          <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
            UNIT JUNC-01 · 4-WAY TELEMETRY
          </span>
        </div>

        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Left / Primary column */}
          <div className="space-y-6 lg:col-span-7">
            <div className="space-y-4">
              <h1
                id="hero-heading"
                className="text-3xl font-semibold leading-[1.12] tracking-tight text-primary sm:text-4xl lg:text-[42px]"
              >
                Adaptive 4-way signal control built on deterministic vision telemetry.
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-secondary sm:text-[15px]">
                <span className="font-medium text-primary">GreenWave AI</span>{' '}
                samples four intersection camera feeds inside calibrated waiting
                zones, converts multi-class detections into weighted Passenger Car
                Unit (PCU) congestion scores, and allocates safety-clamped adaptive
                signal timings with instant operator override governance.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleOpenDashboard}
                className="inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-[13px] font-semibold text-accent-fg transition hover:bg-accent/90"
              >
                Open Dashboard
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleTracePipeline}
                className="inline-flex items-center gap-2 rounded-lg border border-line/25 bg-hw-keycap px-4 py-2.5 text-[13px] font-medium text-primary transition hover:border-line/40 hover:bg-card-hover"
              >
                Trace the Pipeline
                <ArrowDown className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
              </button>
            </div>

            {/* Subtle deterministic control spec strip */}
            <div className="grid grid-cols-1 gap-2.5 border-t border-line/15 pt-5 sm:grid-cols-3">
              <div className="rounded-lg border border-line/15 bg-hw-oled/70 px-3.5 py-2.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-muted">
                  Safety Reserve
                </p>
                <p className="mt-0.5 text-xs font-medium text-primary">
                  Yellow + All-Red Clearance
                </p>
              </div>
              <div className="rounded-lg border border-line/15 bg-hw-oled/70 px-3.5 py-2.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-muted">
                  Fail-Safe Policy
                </p>
                <p className="mt-0.5 text-xs font-medium text-primary">
                  Equal-Split Fallback Mode
                </p>
              </div>
              <div className="rounded-lg border border-line/15 bg-hw-oled/70 px-3.5 py-2.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-muted">
                  Access Control
                </p>
                <p className="mt-0.5 text-xs font-medium text-primary">
                  Role-Gated Operator Deck
                </p>
              </div>
            </div>
          </div>

          {/* Right / Recessed Matte OLED Telemetry Readout Module */}
          <div className="lg:col-span-5">
            <div className="hw-matte-oled rounded-xl border border-line/25 p-4 sm:p-5">
              <div className="mb-4 flex items-center justify-between gap-2 border-b border-line/15 pb-3">
                <div className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-signal-green"
                  />
                  <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-primary">
                    PIPELINE SCHEMATIC
                  </span>
                </div>
                <span className="rounded border border-line/20 bg-hw-keycap px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-secondary">
                  4-STAGE BUS
                </span>
              </div>

              <ol className="relative space-y-2.5">
                {PIPELINE_STAGES.map((stage, index) => {
                  const StageIcon = stage.Icon;
                  const isLast = index === PIPELINE_STAGES.length - 1;
                  return (
                    <li
                      key={stage.code}
                      className="relative flex items-start gap-3 rounded-lg border border-line/15 bg-hw-chassis/70 px-3 py-2.5"
                    >
                      {!isLast && (
                        <span
                          aria-hidden="true"
                          className="absolute left-[23px] top-[34px] h-4 w-px bg-line/25"
                        />
                      )}
                      <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-line/25 bg-hw-oled text-secondary">
                        <StageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10px] font-semibold text-accent">
                            {stage.code}
                          </span>
                          <span className="text-xs font-semibold text-primary">
                            {stage.title}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] leading-snug text-secondary">
                          {stage.detail}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>

              <div className="mt-4 grid grid-cols-2 gap-2 border-t border-line/15 pt-4">
                {TELEMETRY_METRICS.map((metric) => (
                  <div
                    key={metric.value}
                    className="rounded-lg border border-line/15 bg-hw-keycap/65 px-3 py-2"
                  >
                    <p className="font-mono text-xs font-semibold tabular-nums text-primary">
                      {metric.value}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {metric.label}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Connector Output Port (OUT-01 // PIPELINE BUS) for Patch 12 */}
      <div className="flex flex-col items-center">
        <div className="flex items-center gap-2.5 rounded-b-lg border border-t-0 border-line/25 bg-hw-chassis px-4 py-1.5">
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-sm border border-line/30 bg-hw-oled"
          />
          <span className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-secondary">
            OUT-01 // PIPELINE BUS
          </span>
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-sm border border-line/30 bg-hw-oled"
          />
        </div>
        <div
          aria-hidden="true"
          className="h-8 w-px bg-line/30"
        />
      </div>
    </section>
  );
}
