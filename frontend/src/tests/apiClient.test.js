import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  api,
  extractErrorMessage,
  setUnauthorizedHandler,
} from '../api/client';

function makeJsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get: (name) => (name.toLowerCase() === 'content-type' ? 'application/json' : null),
    },
    json: async () => body,
    text: async () => JSON.stringify(body),
  };
}

describe('extractErrorMessage', () => {
  it('extracts string detail and Pydantic v2 validation lists', () => {
    expect(extractErrorMessage({ detail: 'Invalid credentials' })).toBe(
      'Invalid credentials'
    );
    expect(
      extractErrorMessage({
        detail: [
          { loc: ['body', 'cycle_seconds'], msg: 'Input should be a valid integer' },
        ],
      })
    ).toBe('cycle_seconds: Input should be a valid integer');
  });
});

describe('api client auth & 401 handling', () => {
  afterEach(() => {
    setUnauthorizedHandler(null);
  });

  it('sends form-urlencoded credentials on login and skips session-expired handler on 401', async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);

    const mockFetch = vi.fn(async (url, init) => {
      expect(url).toBe('/api/auth/login');
      expect(init.method).toBe('POST');
      expect(init.headers['Content-Type']).toBe('application/x-www-form-urlencoded');
      expect(init.body instanceof URLSearchParams).toBe(true);
      expect(init.body.get('username')).toBe('officer');
      expect(init.body.get('password')).toBe('wrong');
      return makeJsonResponse(401, { detail: 'Incorrect username or password' });
    });

    await expect(api.login('officer', 'wrong', mockFetch)).rejects.toThrow(ApiError);
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('invokes unauthorized handler on 401 for protected endpoints', async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);

    const mockFetch = vi.fn(async (url, init) => {
      expect(url).toBe('/api/cycle/run');
      expect(init.headers.Authorization).toBe('Bearer expired-jwt');
      return makeJsonResponse(401, { detail: 'Could not validate credentials' });
    });

    await expect(api.runCycle('expired-jwt', mockFetch)).rejects.toMatchObject({
      status: 401,
      message: 'Could not validate credentials',
    });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('sends FormData without JSON Content-Type for lane clip upload and supports clip CRUD', async () => {
    const mockFile = new Blob(['mp4-bytes'], { type: 'video/mp4' });
    const mockFetch = vi.fn(async (url, init) => {
      if (url === '/api/config/clips' && init.method === 'GET') {
        expect(init.headers.Authorization).toBe('Bearer admin-jwt');
        return makeJsonResponse(200, { clips: {} });
      }
      if (url === '/api/config/clips/north' && init.method === 'POST') {
        expect(init.headers.Authorization).toBe('Bearer admin-jwt');
        expect(init.headers['Content-Type']).toBeUndefined();
        expect(init.body instanceof FormData).toBe(true);
        return makeJsonResponse(200, { clips: {}, updated_lane: 'north' });
      }
      if (url === '/api/config/clips/north' && init.method === 'DELETE') {
        expect(init.headers.Authorization).toBe('Bearer admin-jwt');
        return makeJsonResponse(200, { clips: {}, updated_lane: 'north' });
      }
      if (url === '/api/config/clips' && init.method === 'DELETE') {
        expect(init.headers.Authorization).toBe('Bearer admin-jwt');
        return makeJsonResponse(200, { clips: {}, updated_lane: null });
      }
      throw new Error(`Unexpected request: ${init.method} ${url}`);
    });

    await api.getLaneClips('admin-jwt', mockFetch);
    const uploaded = await api.uploadLaneClip('north', mockFile, 'admin-jwt', mockFetch);
    expect(uploaded.updated_lane).toBe('north');
    await api.deleteLaneClip('north', 'admin-jwt', mockFetch);
    await api.clearAllLaneClips('admin-jwt', mockFetch);
    expect(mockFetch).toHaveBeenCalledTimes(4);
  });
});
