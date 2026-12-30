import { useCallback, useEffect, useRef, useState } from 'react';
import AdminConfigPanel from './components/AdminConfigPanel';
import AdminConfigPanelV2 from './components/v2/AdminConfigPanelV2';
import AlertBanners from './components/AlertBanners';
import DocsPage from './components/docs/DocsPage';
import HeaderBar from './components/HeaderBar';
import HistoryAuditTabs from './components/HistoryAuditTabs';
import HistoryAuditTabsV2 from './components/v2/HistoryAuditTabsV2';
import IntersectionVisualizer from './components/IntersectionVisualizer';
import IntersectionVisualizerV2 from './components/v2/IntersectionVisualizerV2';
import LandingPage from './components/landing/LandingPage';
import LoginPage from './components/landing/LoginPage';
import LaneGrid from './components/LaneGrid';
import LaneGridV2 from './components/v2/LaneGridV2';
import LoginDialog from './components/LoginDialog';
import OperatorControls from './components/OperatorControls';
import ToastStack from './components/ToastStack';
import {
  APP_ROUTES,
  normalizeAppPath,
  resolveProtectedRoute,
} from './lib/appRoutes';
import { useTrafficStore } from './store/useTrafficStore';

function getScrollBehavior() {
  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return 'auto';
  }
  return 'smooth';
}

function getInitialPathname() {
  if (typeof window === 'undefined') return APP_ROUTES.HOME;
  return normalizeAppPath(window.location.pathname);
}

function getInitialFromDashboard() {
  if (typeof window === 'undefined') return false;
  return Boolean(window.history.state?.fromDashboard);
}

function getInitialPendingAnchor() {
  if (typeof window === 'undefined') return null;
  const path = normalizeAppPath(window.location.pathname);
  if (
    (path === APP_ROUTES.HOME || path === APP_ROUTES.DOCS) &&
    window.location.hash.length > 1
  ) {
    return window.location.hash.slice(1);
  }
  return null;
}

function SessionCheckingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-base px-4 text-primary hw-landing-dot-grid">
      <div
        role="status"
        aria-live="polite"
        className="hw-matte-panel w-full max-w-xs rounded-xl border border-line/25 px-5 py-4"
      >
        <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-secondary">
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full bg-accent"
          />
          AUTH-01 // SESSION CHECK
        </div>
        <p className="mt-2 text-xs font-medium text-primary">
          Verifying operator credentials...
        </p>
      </div>
    </div>
  );
}

export default function App() {
  const [loginOpen, setLoginOpen] = useState(false);
  const [pathname, setPathname] = useState(getInitialPathname);
  const [fromDashboard, setFromDashboard] = useState(getInitialFromDashboard);
  const [pendingAnchor, setPendingAnchor] = useState(getInitialPendingAnchor);

  const uiVersion = useTrafficStore((s) => s.uiVersion);
  const user = useTrafficStore((s) => s.user);
  const token = useTrafficStore((s) => s.token);
  const authChecked = useTrafficStore((s) => s.authChecked);

  const isAuthenticated = Boolean(user && token);
  const wasAuthenticatedRef = useRef(isAuthenticated);

  const resolved = resolveProtectedRoute({
    pathname,
    isAuthenticated,
    authChecked,
  });

  // Normalize unknown or trailing-slash initial URLs in place on mount
  useEffect(() => {
    const rawPath = window.location.pathname;
    const canonical = normalizeAppPath(rawPath);
    if (rawPath !== canonical) {
      window.history.replaceState(
        window.history.state,
        '',
        canonical + window.location.hash
      );
    }
  }, []);

  // Hydrate stored JWT session once on mount without starting dashboard WS
  useEffect(() => {
    useTrafficStore.getState().hydrateAuth();
  }, []);

  // Keep state synchronized with browser back/forward navigation
  useEffect(() => {
    const handlePopState = (event) => {
      const nextPath = normalizeAppPath(window.location.pathname);
      setPathname(nextPath);
      setFromDashboard(
        nextPath === APP_ROUTES.LOGIN && Boolean(event.state?.fromDashboard)
      );
      if (
        (nextPath === APP_ROUTES.HOME || nextPath === APP_ROUTES.DOCS) &&
        window.location.hash.length > 1
      ) {
        setPendingAnchor(window.location.hash.slice(1));
      } else {
        setPendingAnchor(null);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback(
    (targetPath, { replace = false, fromDashboard: nextFromDashboard = false, hash = '' } = {}) => {
      const normalized = normalizeAppPath(targetPath);
      const targetUrl = hash ? `${normalized}${hash}` : normalized;
      const showGateBanner =
        normalized === APP_ROUTES.LOGIN && Boolean(nextFromDashboard);
      const historyState = { fromDashboard: showGateBanner };

      if (replace) {
        window.history.replaceState(historyState, '', targetUrl);
      } else if (
        window.location.pathname !== normalized ||
        window.location.hash !== hash
      ) {
        window.history.pushState(historyState, '', targetUrl);
      }

      setPathname(normalized);
      setFromDashboard(showGateBanner);

      if (!hash) {
        setPendingAnchor(null);
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    []
  );

  const navigateAnchor = useCallback(
    (anchorId) => {
      if (!anchorId) return;
      const hash = `#${anchorId}`;

      if (resolved.route === APP_ROUTES.HOME && !resolved.waitingAuth) {
        if (
          window.location.pathname !== APP_ROUTES.HOME ||
          window.location.hash !== hash
        ) {
          window.history.replaceState(null, '', `${APP_ROUTES.HOME}${hash}`);
        }
        const target = document.getElementById(anchorId);
        if (target) {
          target.scrollIntoView({
            behavior: getScrollBehavior(),
            block: 'start',
          });
        }
        return;
      }

      // Cross-route anchor (e.g. clicking Pipeline/Safety/Architecture on /login):
      // navigate to '/' first and scroll once LandingPage mounts.
      setPendingAnchor(anchorId);
      navigate(APP_ROUTES.HOME, { hash });
    },
    [navigate, resolved.route, resolved.waitingAuth]
  );

  // Sync canonical protected-route redirects into browser URL
  useEffect(() => {
    if (!resolved.waitingAuth && resolved.route !== pathname) {
      const gatedDirectDashboardVisit =
        resolved.route === APP_ROUTES.LOGIN &&
        pathname === APP_ROUTES.DASHBOARD &&
        !wasAuthenticatedRef.current;

      window.history.replaceState(
        { fromDashboard: gatedDirectDashboardVisit },
        '',
        resolved.route
      );
      setPathname(resolved.route);
      setFromDashboard(gatedDirectDashboardVisit);
    }

    wasAuthenticatedRef.current = isAuthenticated;
  }, [isAuthenticated, pathname, resolved.route, resolved.waitingAuth]);

  // Execute deferred cross-route or initial anchor scroll after Home or Docs mounts
  useEffect(() => {
    if (
      resolved.waitingAuth ||
      (resolved.route !== APP_ROUTES.HOME && resolved.route !== APP_ROUTES.DOCS) ||
      !pendingAnchor
    ) {
      return undefined;
    }

    const frameId = window.requestAnimationFrame(() => {
      const target = document.getElementById(pendingAnchor);
      if (target) {
        target.scrollIntoView({
          behavior: getScrollBehavior(),
          block: 'start',
        });
      }
      setPendingAnchor(null);
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [pendingAnchor, resolved.route, resolved.waitingAuth]);

  // Start dashboard polling & WebSocket ONLY when authenticated and on /dashboard
  const isDashboardActive =
    isAuthenticated &&
    !resolved.waitingAuth &&
    resolved.route === APP_ROUTES.DASHBOARD;

  useEffect(() => {
    if (!isDashboardActive) {
      return undefined;
    }

    useTrafficStore.getState().bootstrapDashboard();
    return () => {
      useTrafficStore.getState().disconnectWs();
    };
  }, [isDashboardActive]);

  const handleLoginSuccess = useCallback(() => {
    navigate(APP_ROUTES.DASHBOARD, { replace: true });
  }, [navigate]);

  let content = null;

  if (resolved.waitingAuth) {
    content = <SessionCheckingScreen />;
  } else if (resolved.route === APP_ROUTES.HOME) {
    content = (
      <LandingPage
        currentRoute={resolved.route}
        isAuthenticated={isAuthenticated}
        user={user}
        onNavigate={navigate}
        onNavigateAnchor={navigateAnchor}
      />
    );
  } else if (resolved.route === APP_ROUTES.DOCS) {
    content = (
      <DocsPage
        currentRoute={resolved.route}
        isAuthenticated={isAuthenticated}
        user={user}
        onNavigate={navigate}
        onNavigateAnchor={navigateAnchor}
      />
    );
  } else if (resolved.route === APP_ROUTES.LOGIN) {
    content = (
      <LoginPage
        currentRoute={resolved.route}
        fromDashboard={fromDashboard}
        onNavigate={navigate}
        onNavigateAnchor={navigateAnchor}
        onLoginSuccess={handleLoginSuccess}
      />
    );
  } else {
    content = (
      <div className="min-h-screen bg-base text-primary" data-ui={uiVersion}>
        <HeaderBar onOpenLogin={() => setLoginOpen(true)} />

        <main className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          <AlertBanners />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-8">
              {uiVersion === 'v2' ? (
                <IntersectionVisualizerV2 />
              ) : (
                <IntersectionVisualizer />
              )}
            </div>
            <div className="lg:col-span-4">
              <OperatorControls onOpenLogin={() => setLoginOpen(true)} />
            </div>
          </div>

          {uiVersion === 'v2' ? <LaneGridV2 /> : <LaneGrid />}

          {uiVersion === 'v2' ? <HistoryAuditTabsV2 /> : <HistoryAuditTabs />}

          {uiVersion === 'v2' ? <AdminConfigPanelV2 /> : <AdminConfigPanel />}
        </main>

        <LoginDialog open={loginOpen} onClose={() => setLoginOpen(false)} />
      </div>
    );
  }

  return (
    <>
      {content}
      <ToastStack />
    </>
  );
}
