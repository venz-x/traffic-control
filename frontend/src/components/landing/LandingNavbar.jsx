import { useEffect, useId, useState } from 'react';
import { Activity, ArrowRight, LogIn, Menu, ShieldCheck, X } from 'lucide-react';
import { APP_ROUTES, getDashboardEntryRoute } from '../../lib/appRoutes';

const ANCHOR_ITEMS = Object.freeze([
  { id: 'pipeline', label: 'Pipeline' },
  { id: 'safety', label: 'Safety' },
  { id: 'architecture', label: 'Architecture' },
]);

function RackEar({ side }) {
  const isLeft = side === 'left';
  return (
    <div
      aria-hidden="true"
      className={`hidden sm:flex h-[60px] w-7 md:w-8 shrink-0 flex-col items-center justify-between py-1.5 border border-line/25 hw-rack-ear ${
        isLeft
          ? 'rounded-l-md border-r-hw-oled'
          : 'rounded-r-md border-l-hw-oled'
      }`}
    >
      <span className="h-[7px] w-[7px] rounded-full hw-rack-rivet" />
      <span className="h-4 w-[7px] rounded-full border border-line/25 hw-rack-slot" />
      <span className="h-[7px] w-[7px] rounded-full hw-rack-rivet" />
    </div>
  );
}

function RackSeamChamfer({ side }) {
  const isLeft = side === 'left';
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 6 60"
      preserveAspectRatio="none"
      className="hidden sm:block h-[60px] w-[6px] shrink-0"
    >
      <polygon
        points={isLeft ? '0,5 6,0 6,60 0,55' : '0,0 6,5 6,55 0,60'}
        fill="rgb(var(--hw-chassis))"
      />
      <line
        x1={isLeft ? 0 : 0}
        y1={isLeft ? 5 : 0}
        x2={isLeft ? 6 : 6}
        y2={isLeft ? 0 : 5}
        stroke="rgb(var(--border-color) / 0.25)"
        strokeWidth="1"
      />
      <line
        x1={isLeft ? 0 : 0}
        y1={isLeft ? 55 : 60}
        x2={isLeft ? 6 : 6}
        y2={isLeft ? 60 : 55}
        stroke="rgb(var(--border-color) / 0.25)"
        strokeWidth="1"
      />
      <line
        x1={isLeft ? 0.5 : 5.5}
        y1="5"
        x2={isLeft ? 0.5 : 5.5}
        y2="55"
        stroke="rgb(var(--hw-oled) / 0.9)"
        strokeWidth="1"
      />
    </svg>
  );
}

export default function LandingNavbar({
  currentRoute,
  isAuthenticated,
  user,
  onNavigate,
  onNavigateAnchor,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileMenuId = useId();

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [currentRoute]);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  const handleHomeClick = (event) => {
    event.preventDefault();
    setMobileMenuOpen(false);
    onNavigate(APP_ROUTES.HOME);
  };

  const handleAnchorClick = (event, anchorId) => {
    event.preventDefault();
    setMobileMenuOpen(false);
    onNavigateAnchor(anchorId);
  };

  const handleDocsClick = (event) => {
    event.preventDefault();
    setMobileMenuOpen(false);
    onNavigate(APP_ROUTES.DOCS);
  };

  const handleDashboardClick = (event) => {
    event.preventDefault();
    setMobileMenuOpen(false);
    const targetRoute = getDashboardEntryRoute(isAuthenticated);
    onNavigate(targetRoute, { fromDashboard: !isAuthenticated });
  };

  const handleLoginClick = (event) => {
    event.preventDefault();
    setMobileMenuOpen(false);
    onNavigate(APP_ROUTES.LOGIN, { fromDashboard: false });
  };

  return (
    <header className="sticky top-0 z-30 border-b border-line/15 bg-base/95 backdrop-blur-sm">
      <div className="mx-auto max-w-[1360px] px-2.5 py-2.5 sm:px-4 lg:px-6">
        <div className="flex items-stretch">
          <RackEar side="left" />
          <RackSeamChamfer side="left" />

          <div className="hw-rack-faceplate flex min-h-[56px] sm:h-[60px] min-w-0 flex-1 items-center justify-between gap-3 rounded-lg sm:rounded-none border border-line/25 sm:border-x-0 px-3.5 sm:px-5">
            {/* Left: Brand mark + SYS-01 micro-tag + quiet status pip */}
            <a
              href={APP_ROUTES.HOME}
              onClick={handleHomeClick}
              className="group inline-flex min-w-0 items-center gap-2.5 rounded-md py-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-line/25 bg-hw-oled text-accent">
                <Activity className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate text-sm font-semibold tracking-tight text-primary">
                  GreenWave AI
                </span>
                <span className="hidden sm:inline-flex items-center gap-1.5 rounded border border-line/20 bg-hw-oled px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-secondary">
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-signal-green"
                  />
                  SYS-01
                </span>
              </span>
            </a>

            {/* Center: Product anchor links + gated Dashboard link */}
            <nav
              aria-label="Primary navigation"
              className="hidden md:flex items-center gap-1"
            >
              {ANCHOR_ITEMS.map((item) => (
                <a
                  key={item.id}
                  href={`/#${item.id}`}
                  onClick={(event) => handleAnchorClick(event, item.id)}
                  className="rounded-md px-3 py-1.5 text-[13px] font-medium text-secondary transition hover:bg-hw-keycap hover:text-primary"
                >
                  {item.label}
                </a>
              ))}
              <a
                href={APP_ROUTES.DOCS}
                onClick={handleDocsClick}
                aria-current={
                  currentRoute === APP_ROUTES.DOCS ? 'page' : undefined
                }
                className={`rounded-md px-3 py-1.5 text-[13px] font-medium transition ${
                  currentRoute === APP_ROUTES.DOCS
                    ? 'border border-accent/45 bg-hw-oled text-primary'
                    : 'text-secondary hover:bg-hw-keycap hover:text-primary'
                }`}
              >
                Docs
              </a>
              <a
                href={getDashboardEntryRoute(isAuthenticated)}
                onClick={handleDashboardClick}
                className="rounded-md px-3 py-1.5 text-[13px] font-medium text-secondary transition hover:bg-hw-keycap hover:text-primary"
              >
                Dashboard
              </a>
            </nav>

            {/* Right: Auth actions */}
            <div className="hidden md:flex items-center gap-2">
              {isAuthenticated && user ? (
                <>
                  <div className="inline-flex items-center gap-2 rounded-md border border-line/20 bg-hw-oled px-2.5 py-1.5">
                    <ShieldCheck
                      className="h-3.5 w-3.5 text-accent"
                      aria-hidden="true"
                    />
                    <span className="text-xs font-medium text-primary">
                      {user.username}
                    </span>
                    <span className="rounded border border-line/20 bg-hw-keycap px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-secondary">
                      {user.role}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleDashboardClick}
                    className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3.5 py-1.5 text-xs font-semibold text-accent-fg transition hover:bg-accent/90"
                  >
                    Open Dashboard
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleLoginClick}
                    aria-current={
                      currentRoute === APP_ROUTES.LOGIN ? 'page' : undefined
                    }
                    className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition ${
                      currentRoute === APP_ROUTES.LOGIN
                        ? 'border-accent/50 bg-hw-oled text-primary'
                        : 'border-line/25 bg-hw-keycap text-secondary hover:border-line/40 hover:text-primary'
                    }`}
                  >
                    <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                    Login
                  </button>
                  <button
                    type="button"
                    onClick={handleDashboardClick}
                    className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3.5 py-1.5 text-xs font-semibold text-accent-fg transition hover:bg-accent/90"
                  >
                    Dashboard
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>

            {/* Mobile menu toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls={mobileMenuId}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="inline-flex md:hidden h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line/25 bg-hw-keycap text-secondary transition hover:border-line/40 hover:text-primary"
            >
              {mobileMenuOpen ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>

          <RackSeamChamfer side="right" />
          <RackEar side="right" />
        </div>

        {/* Responsive mobile drawer */}
        {mobileMenuOpen && (
          <div
            id={mobileMenuId}
            className="mt-2 rounded-lg border border-line/25 bg-hw-chassis p-3 md:hidden"
          >
            <nav
              aria-label="Mobile navigation"
              className="flex flex-col gap-1 border-b border-line/15 pb-3"
            >
              {ANCHOR_ITEMS.map((item) => (
                <a
                  key={item.id}
                  href={`/#${item.id}`}
                  onClick={(event) => handleAnchorClick(event, item.id)}
                  className="rounded-md px-3 py-2 text-[13px] font-medium text-secondary transition hover:bg-hw-keycap hover:text-primary"
                >
                  {item.label}
                </a>
              ))}
              <a
                href={APP_ROUTES.DOCS}
                onClick={handleDocsClick}
                aria-current={
                  currentRoute === APP_ROUTES.DOCS ? 'page' : undefined
                }
                className={`rounded-md px-3 py-2 text-[13px] font-medium transition ${
                  currentRoute === APP_ROUTES.DOCS
                    ? 'border border-accent/45 bg-hw-oled text-primary'
                    : 'text-secondary hover:bg-hw-keycap hover:text-primary'
                }`}
              >
                Docs
              </a>
              <a
                href={getDashboardEntryRoute(isAuthenticated)}
                onClick={handleDashboardClick}
                className="rounded-md px-3 py-2 text-[13px] font-medium text-secondary transition hover:bg-hw-keycap hover:text-primary"
              >
                Dashboard
              </a>
            </nav>

            <div className="mt-3 flex flex-col gap-2">
              {isAuthenticated && user ? (
                <>
                  <div className="flex items-center justify-between rounded-md border border-line/20 bg-hw-oled px-3 py-2">
                    <span className="inline-flex items-center gap-2 text-xs font-medium text-primary">
                      <ShieldCheck
                        className="h-3.5 w-3.5 text-accent"
                        aria-hidden="true"
                      />
                      {user.username}
                    </span>
                    <span className="rounded border border-line/20 bg-hw-keycap px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-secondary">
                      {user.role}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleDashboardClick}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-accent px-3.5 py-2 text-xs font-semibold text-accent-fg transition hover:bg-accent/90"
                  >
                    Open Dashboard
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleLoginClick}
                    className="inline-flex items-center justify-center gap-1.5 rounded-md border border-line/25 bg-hw-keycap px-3 py-2 text-xs font-medium text-primary transition hover:border-line/40"
                  >
                    <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                    Login
                  </button>
                  <button
                    type="button"
                    onClick={handleDashboardClick}
                    className="inline-flex items-center justify-center gap-1.5 rounded-md bg-accent px-3 py-2 text-xs font-semibold text-accent-fg transition hover:bg-accent/90"
                  >
                    Dashboard
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
