import { DEFAULT_JUNCTION_ID } from '../constants/traffic';

export const TOKEN_STORAGE_KEY = 'greenwave_access_token';

export class ApiError extends Error {
  constructor(message, status, detail = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }
}

let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

/**
 * Extract readable error message from FastAPI string or Pydantic v2 list detail payloads.
 */
export function extractErrorMessage(payload, fallback = 'Request failed') {
  if (!payload) return fallback;
  if (typeof payload === 'string') return payload;
  const detail = payload.detail;
  if (typeof detail === 'string' && detail.trim()) {
    return detail;
  }
  if (Array.isArray(detail) && detail.length > 0) {
    return detail
      .map((item) => {
        if (typeof item === 'string') return item;
        const loc = Array.isArray(item.loc)
          ? item.loc.filter((part) => part !== 'body').join('.')
          : '';
        const msg = item.msg || JSON.stringify(item);
        return loc ? `${loc}: ${msg}` : msg;
      })
      .join('; ');
  }
  if (typeof payload.message === 'string' && payload.message.trim()) {
    return payload.message;
  }
  return fallback;
}

export function getStoredToken() {
  try {
    return typeof localStorage !== 'undefined'
      ? localStorage.getItem(TOKEN_STORAGE_KEY)
      : null;
  } catch {
    return null;
  }
}

export function setStoredToken(token) {
  try {
    if (typeof localStorage === 'undefined') return;
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage unavailability in restricted browser contexts
  }
}

async function request(path, options = {}) {
  const {
    method = 'GET',
    token = null,
    body = undefined,
    headers = {},
    skipUnauthorizedHandler = false,
    fetchImpl = fetch,
  } = options;

  const requestHeaders = { ...headers };
  if (token) {
    requestHeaders.Authorization = `Bearer ${token}`;
  }

  let requestBody = body;
  if (
    body !== undefined &&
    !(body instanceof URLSearchParams) &&
    !(body instanceof FormData) &&
    typeof body !== 'string'
  ) {
    requestHeaders['Content-Type'] = 'application/json';
    requestBody = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetchImpl(path, {
      method,
      headers: requestHeaders,
      body: requestBody,
    });
  } catch {
    throw new ApiError('Unable to reach backend server', 0);
  }

  const contentType = response.headers?.get?.('content-type') || '';
  const isJson = contentType.includes('application/json');
  const data = isJson ? await response.json().catch(() => null) : await response.text().catch(() => null);

  if (!response.ok) {
    const message = extractErrorMessage(data, `HTTP ${response.status}`);
    if (response.status === 401 && !skipUnauthorizedHandler) {
      setStoredToken(null);
      if (typeof unauthorizedHandler === 'function') {
        unauthorizedHandler(message);
      }
    }
    throw new ApiError(message, response.status, data?.detail ?? data);
  }

  return data;
}

export const api = {
  getHealth(fetchImpl) {
    return request('/api/health', { fetchImpl });
  },

  login(username, password, fetchImpl) {
    const params = new URLSearchParams();
    params.set('username', username);
    params.set('password', password);
    return request('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params,
      skipUnauthorizedHandler: true,
      fetchImpl,
    });
  },

  getMe(token, fetchImpl) {
    return request('/api/auth/me', { token, fetchImpl });
  },

  runCycle(token, fetchImpl) {
    return request('/api/cycle/run', { method: 'POST', token, fetchImpl });
  },

  getLatestCycle(fetchImpl) {
    return request('/api/cycle/latest', { fetchImpl });
  },

  getCycleHistory(limit = 20, fetchImpl) {
    return request(`/api/cycle/history?limit=${encodeURIComponent(limit)}`, { fetchImpl });
  },

  getActiveOverride(fetchImpl) {
    return request('/api/override', { fetchImpl });
  },

  getOverrideHistory(limit = 20, fetchImpl) {
    return request(`/api/override/history?limit=${encodeURIComponent(limit)}`, { fetchImpl });
  },

  activateOverride(token, { lane, reason, junction_id = DEFAULT_JUNCTION_ID }, fetchImpl) {
    return request('/api/override', {
      method: 'POST',
      token,
      body: { lane, reason, junction_id },
      fetchImpl,
    });
  },

  clearOverride(token, fetchImpl) {
    return request('/api/override', {
      method: 'DELETE',
      token,
      fetchImpl,
    });
  },

  getConfig(fetchImpl) {
    return request('/api/config', { fetchImpl });
  },

  updateLaneZone(token, lane, points, fetchImpl) {
    return request(`/api/zones/${encodeURIComponent(lane)}`, {
      method: 'PUT',
      token,
      body: { points },
      fetchImpl,
    });
  },

  updateTimingConfig(token, timingConfig, fetchImpl) {
    return request('/api/config/timing', {
      method: 'PUT',
      token,
      body: timingConfig,
      fetchImpl,
    });
  },

  getLaneClips(token, fetchImpl) {
    return request('/api/config/clips', { token, fetchImpl });
  },

  uploadLaneClip(lane, file, token, fetchImpl) {
    const formData = new FormData();
    formData.append('file', file);
    return request(`/api/config/clips/${encodeURIComponent(lane)}`, {
      method: 'POST',
      token,
      body: formData,
      fetchImpl,
    });
  },

  deleteLaneClip(lane, token, fetchImpl) {
    return request(`/api/config/clips/${encodeURIComponent(lane)}`, {
      method: 'DELETE',
      token,
      fetchImpl,
    });
  },

  clearAllLaneClips(token, fetchImpl) {
    return request('/api/config/clips', {
      method: 'DELETE',
      token,
      fetchImpl,
    });
  },

  getSnapshotUrl(lane, version) {
    const base = `/api/snapshots/${encodeURIComponent(lane)}`;
    return version ? `${base}?t=${encodeURIComponent(version)}` : base;
  },

  getCyclesWsUrl() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}/ws/cycles`;
  },
};

export const getLaneClips = (token, fetchImpl) => api.getLaneClips(token, fetchImpl);
export const uploadLaneClip = (lane, file, token, fetchImpl) =>
  api.uploadLaneClip(lane, file, token, fetchImpl);
export const deleteLaneClip = (lane, token, fetchImpl) =>
  api.deleteLaneClip(lane, token, fetchImpl);
export const clearAllLaneClips = (token, fetchImpl) =>
  api.clearAllLaneClips(token, fetchImpl);
