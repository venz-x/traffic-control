import { describe, expect, it } from 'vitest';
import {
  APP_ROUTES,
  getDashboardEntryRoute,
  normalizeAppPath,
  resolveProtectedRoute,
} from '../lib/appRoutes';

describe('APP_ROUTES and normalizeAppPath', () => {
  it('exposes canonical frozen route paths', () => {
    expect(APP_ROUTES).toEqual({
      HOME: '/',
      DOCS: '/docs',
      LOGIN: '/login',
      DASHBOARD: '/dashboard',
    });
    expect(Object.isFrozen(APP_ROUTES)).toBe(true);
  });

  it('normalizes valid paths and strips trailing slashes, query strings, and hashes', () => {
    expect(normalizeAppPath('/')).toBe('/');
    expect(normalizeAppPath('///')).toBe('/');
    expect(normalizeAppPath('/docs')).toBe('/docs');
    expect(normalizeAppPath('/docs/')).toBe('/docs');
    expect(normalizeAppPath('/docs///')).toBe('/docs');
    expect(normalizeAppPath('/docs#math')).toBe('/docs');
    expect(normalizeAppPath('/docs/?section=api#api')).toBe('/docs');
    expect(normalizeAppPath('/login')).toBe('/login');
    expect(normalizeAppPath('/login/')).toBe('/login');
    expect(normalizeAppPath('/login///')).toBe('/login');
    expect(normalizeAppPath('/dashboard')).toBe('/dashboard');
    expect(normalizeAppPath('/dashboard/')).toBe('/dashboard');
    expect(normalizeAppPath('/dashboard/?tab=audit#top')).toBe('/dashboard');
    expect(normalizeAppPath('/#pipeline')).toBe('/');
  });

  it('maps unknown, nested, empty, or non-string paths safely to /', () => {
    expect(normalizeAppPath('/unknown')).toBe('/');
    expect(normalizeAppPath('/dashboard/settings')).toBe('/');
    expect(normalizeAppPath('/login/reset')).toBe('/');
    expect(normalizeAppPath('')).toBe('/');
    expect(normalizeAppPath('   ')).toBe('/');
    expect(normalizeAppPath(null)).toBe('/');
    expect(normalizeAppPath(undefined)).toBe('/');
    expect(normalizeAppPath(42)).toBe('/');
  });
});

describe('resolveProtectedRoute', () => {
  it('gates unauthenticated /dashboard visits to /login once authChecked is true', () => {
    expect(
      resolveProtectedRoute({
        pathname: '/dashboard',
        isAuthenticated: false,
        authChecked: true,
      })
    ).toEqual({ route: '/login', waitingAuth: false });

    expect(
      resolveProtectedRoute({
        pathname: '/dashboard/',
        isAuthenticated: false,
        authChecked: true,
      })
    ).toEqual({ route: '/login', waitingAuth: false });
  });

  it('waits without bouncing while authChecked is false on /dashboard and /login', () => {
    expect(
      resolveProtectedRoute({
        pathname: '/dashboard',
        isAuthenticated: false,
        authChecked: false,
      })
    ).toEqual({ route: '/dashboard', waitingAuth: true });

    expect(
      resolveProtectedRoute({
        pathname: '/login',
        isAuthenticated: false,
        authChecked: false,
      })
    ).toEqual({ route: '/login', waitingAuth: true });
  });

  it('allows authenticated users onto /dashboard and redirects authenticated /login to /dashboard', () => {
    expect(
      resolveProtectedRoute({
        pathname: '/dashboard',
        isAuthenticated: true,
        authChecked: true,
      })
    ).toEqual({ route: '/dashboard', waitingAuth: false });

    expect(
      resolveProtectedRoute({
        pathname: '/login',
        isAuthenticated: true,
        authChecked: true,
      })
    ).toEqual({ route: '/dashboard', waitingAuth: false });

    expect(
      resolveProtectedRoute({
        pathname: '/login/',
        isAuthenticated: true,
        authChecked: false,
      })
    ).toEqual({ route: '/dashboard', waitingAuth: false });
  });

  it('allows unauthenticated users to view /login once authChecked is true', () => {
    expect(
      resolveProtectedRoute({
        pathname: '/login',
        isAuthenticated: false,
        authChecked: true,
      })
    ).toEqual({ route: '/login', waitingAuth: false });
  });

  it('keeps / accessible in both authenticated and unauthenticated states without waiting', () => {
    expect(
      resolveProtectedRoute({
        pathname: '/',
        isAuthenticated: false,
        authChecked: false,
      })
    ).toEqual({ route: '/', waitingAuth: false });

    expect(
      resolveProtectedRoute({
        pathname: '/',
        isAuthenticated: false,
        authChecked: true,
      })
    ).toEqual({ route: '/', waitingAuth: false });

    expect(
      resolveProtectedRoute({
        pathname: '/',
        isAuthenticated: true,
        authChecked: true,
      })
    ).toEqual({ route: '/', waitingAuth: false });

    expect(
      resolveProtectedRoute({
        pathname: '/non-existent',
        isAuthenticated: false,
        authChecked: true,
      })
    ).toEqual({ route: '/', waitingAuth: false });
  });

  it('keeps /docs publicly accessible across all auth and hydration states', () => {
    expect(
      resolveProtectedRoute({
        pathname: '/docs',
        isAuthenticated: false,
        authChecked: false,
      })
    ).toEqual({ route: '/docs', waitingAuth: false });

    expect(
      resolveProtectedRoute({
        pathname: '/docs/',
        isAuthenticated: false,
        authChecked: true,
      })
    ).toEqual({ route: '/docs', waitingAuth: false });

    expect(
      resolveProtectedRoute({
        pathname: '/docs#math',
        isAuthenticated: true,
        authChecked: false,
      })
    ).toEqual({ route: '/docs', waitingAuth: false });

    expect(
      resolveProtectedRoute({
        pathname: '/docs',
        isAuthenticated: true,
        authChecked: true,
      })
    ).toEqual({ route: '/docs', waitingAuth: false });
  });
});

describe('getDashboardEntryRoute', () => {
  it('routes unauthenticated callers to /login and authenticated callers to /dashboard', () => {
    expect(getDashboardEntryRoute(false)).toBe('/login');
    expect(getDashboardEntryRoute(null)).toBe('/login');
    expect(getDashboardEntryRoute(undefined)).toBe('/login');
    expect(getDashboardEntryRoute(true)).toBe('/dashboard');
  });
});
