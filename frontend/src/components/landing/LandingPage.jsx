import LandingHero from './LandingHero';
import LandingNavbar from './LandingNavbar';

export default function LandingPage({
  currentRoute,
  isAuthenticated,
  user,
  onNavigate,
  onNavigateAnchor,
}) {
  return (
    <div className="min-h-screen bg-base text-primary hw-landing-dot-grid">
      <LandingNavbar
        currentRoute={currentRoute}
        isAuthenticated={isAuthenticated}
        user={user}
        onNavigate={onNavigate}
        onNavigateAnchor={onNavigateAnchor}
      />

      <main className="pb-16">
        <LandingHero
          isAuthenticated={isAuthenticated}
          onNavigate={onNavigate}
          onNavigateAnchor={onNavigateAnchor}
        />

        {/* Minimal Patch 12 pipeline bus anchor placeholder connected to OUT-01 */}
        <section
          id="pipeline"
          aria-label="Hardware telemetry pipeline"
          className="mx-auto max-w-[1360px] scroll-mt-24 px-3 sm:px-4 lg:px-6"
        >
          <div className="hw-matte-panel rounded-2xl border border-line/20 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/15 pb-3">
              <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-secondary">
                IN-01 // SIGNAL PIPELINE BUS
              </span>
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
                MODULAR EXPANSION BAY
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="rounded-xl border border-line/15 bg-hw-oled/75 p-4">
                <p className="font-mono text-[10px] uppercase tracking-wider text-accent">
                  STAGE 01–02 · PIPELINE
                </p>
                <h2 className="mt-1 text-sm font-semibold text-primary">
                  Vision Zones &amp; PCU Weighting
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-secondary">
                  Per-lane waiting polygons and weighted Passenger Car Unit scoring
                  feed deterministic congestion metrics into the timing allocator.
                </p>
              </div>

              <div
                id="safety"
                className="scroll-mt-24 rounded-xl border border-line/15 bg-hw-oled/75 p-4"
              >
                <p className="font-mono text-[10px] uppercase tracking-wider text-accent">
                  STAGE 03 · SAFETY
                </p>
                <h2 className="mt-1 text-sm font-semibold text-primary">
                  Safety Clamps &amp; Fallback Policy
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-secondary">
                  Min/max green clamps, yellow and all-red clearance reserves, and
                  equal-split fallback keep every phase strictly bounded.
                </p>
              </div>

              <div
                id="architecture"
                className="scroll-mt-24 rounded-xl border border-line/15 bg-hw-oled/75 p-4"
              >
                <p className="font-mono text-[10px] uppercase tracking-wider text-accent">
                  STAGE 04 · ARCHITECTURE
                </p>
                <h2 className="mt-1 text-sm font-semibold text-primary">
                  Live Control Deck &amp; Audit Sync
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-secondary">
                  FastAPI, PostgreSQL, and WebSocket telemetry power authenticated
                  operator overrides and live cycle inspection.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
