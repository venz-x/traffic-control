export const APP_ROUTES = Object.freeze({
  HOME: '/',
  DOCS: '/docs',
  LOGIN: '/login',
  DASHBOARD: '/dashboard',
});

const VALID_ROUTE_SET = new Set(Object.values(APP_ROUTES));

/**
 * Normalize a pathname string into a supported route ('/', '/docs', '/login', '/dashboard').
 * Strips query strings/hashes, trims trailing slashes, and maps unknown paths safely to '/'.
 */
export function normalizeAppPath(pathname) {
  if (typeof pathname !== 'string') {
    return APP_ROUTES.HOME;
  }

  const withoutQueryOrHash = pathname.split(/[?#]/, 1)[0].trim();
  if (!withoutQueryOrHash) {
    return APP_ROUTES.HOME;
  }

  const prefixed = withoutQueryOrHash.startsWith('/')
    ? withoutQueryOrHash
    : `/${withoutQueryOrHash}`;
  const normalized = prefixed.replace(/\/+$/, '') || APP_ROUTES.HOME;

  return VALID_ROUTE_SET.has(normalized) ? normalized : APP_ROUTES.HOME;
}

/**
 * Resolve the canonical route and auth-wait state for the requested pathname.
 * - '/' and '/docs' are always publicly accessible regardless of auth state.
 * - '/dashboard' requires authentication; while authChecked is false, wait without bouncing.
 * - '/login' redirects to '/dashboard' once authenticated.
 */
export function resolveProtectedRoute({
  pathname,
  isAuthenticated = false,
  authChecked = false,
} = {}) {
  const normalized = normalizeAppPath(pathname);

  if (normalized === APP_ROUTES.HOME || normalized === APP_ROUTES.DOCS) {
    return { route: normalized, waitingAuth: false };
  }

  if (normalized === APP_ROUTES.DASHBOARD) {
    if (isAuthenticated) {
      return { route: APP_ROUTES.DASHBOARD, waitingAuth: false };
    }
    if (!authChecked) {
      return { route: APP_ROUTES.DASHBOARD, waitingAuth: true };
    }
    return { route: APP_ROUTES.LOGIN, waitingAuth: false };
  }

  // normalized === APP_ROUTES.LOGIN
  if (isAuthenticated) {
    return { route: APP_ROUTES.DASHBOARD, waitingAuth: false };
  }
  if (!authChecked) {
    return { route: APP_ROUTES.LOGIN, waitingAuth: true };
  }
  return { route: APP_ROUTES.LOGIN, waitingAuth: false };
}

/**
 * Return the target route when clicking a Dashboard entry point from the landing page.
 */
export function getDashboardEntryRoute(isAuthenticated) {
  return isAuthenticated ? APP_ROUTES.DASHBOARD : APP_ROUTES.LOGIN;
}
