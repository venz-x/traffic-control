import { Activity } from 'lucide-react';
import { APP_ROUTES, getDashboardEntryRoute } from '../../lib/appRoutes';

const FOOTER_ANCHORS = Object.freeze([
  { id: 'pipeline', label: 'Pipeline' },
  { id: 'safety', label: 'Safety' },
  { id: 'architecture', label: 'Architecture' },
]);

export default function LandingFooter({
  currentRoute = null,
  isAuthenticated,
  onNavigate,
  onNavigateAnchor,
}) {
  const handleAnchorClick = (event, anchorId) => {
    event.preventDefault();
    onNavigateAnchor(anchorId);
  };

  const handleDocsClick = (event) => {
    event.preventDefault();
    onNavigate(APP_ROUTES.DOCS);
  };

  const handleDashboardClick = (event) => {
    event.preventDefault();
    const targetRoute = getDashboardEntryRoute(isAuthenticated);
    onNavigate(targetRoute, { fromDashboard: !isAuthenticated });
  };

  return (
    <footer className="border-t border-line/15 bg-hw-chassis/75">
      <div className="mx-auto flex max-w-[1360px] flex-col items-start justify-between gap-4 px-3 py-5 sm:flex-row sm:items-center sm:px-4 lg:px-6">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-md border border-line/25 bg-hw-oled text-accent">
            <Activity className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-semibold tracking-tight text-primary">
              GreenWave AI
            </p>
            <p className="text-[11px] text-muted">
              4-Way Adaptive Intersection Control
            </p>
          </div>
        </div>

        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center gap-1.5"
        >
          {FOOTER_ANCHORS.map((item) => (
            <a
              key={item.id}
              href={`/#${item.id}`}
              onClick={(event) => handleAnchorClick(event, item.id)}
              className="rounded-md px-2.5 py-1.5 text-xs font-medium text-secondary transition hover:bg-hw-keycap hover:text-primary"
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
            className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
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
            className="rounded-md border border-line/25 bg-hw-keycap px-3 py-1.5 text-xs font-medium text-primary transition hover:border-line/40"
          >
            Dashboard
          </a>
        </nav>
      </div>
    </footer>
  );
}
