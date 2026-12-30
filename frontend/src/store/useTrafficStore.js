import { create } from 'zustand';
import {
  api,
  getStoredToken,
  setStoredToken,
  setUnauthorizedHandler,
} from '../api/client';
import {
  getStoredUiVersion,
  normalizeUiVersion,
  setStoredUiVersion,
} from '../lib/uiVersion';

let activeSocket = null;
let reconnectTimer = null;
let wsGeneration = 0;
let reconnectAttempt = 0;
let noticeCounter = 0;
let authHydrationPromise = null;

function clearReconnectTimer() {
  if (reconnectTimer !== null) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

function closeSocketSafely(socket) {
  if (!socket) return;
  socket.onopen = null;
  socket.onmessage = null;
  socket.onerror = null;
  socket.onclose = null;
  try {
    socket.close();
  } catch {
    // Ignore close errors on stale or already-closed sockets
  }
}

export const useTrafficStore = create((set, get) => {
  const initialToken = getStoredToken();

  setUnauthorizedHandler(() => {
    const hadSession = Boolean(get().token || get().user);
    set({ token: null, user: null, authChecked: true });
    get().disconnectWs();
    if (hadSession) {
      get().pushNotice('warning', 'Session expired. Please sign in again.');
    }
  });

  return {
    health: null,
    user: null,
    token: initialToken,
    authChecked: !initialToken,
    uiVersion: getStoredUiVersion(),
    cycle: null,
    cycleReceivedAt: null,
    cycleHistory: [],
    activeOverride: null,
    overrideHistory: [],
    config: null,
    wsStatus: 'connecting',
    snapshotVersion: 0,
    isRunningCycle: false,
    isSubmittingOverride: false,
    isSavingConfig: false,
    notices: [],

    pushNotice(kind, message) {
      const id = ++noticeCounter;
      set((state) => ({
        notices: [...state.notices.slice(-3), { id, kind, message }],
      }));
      setTimeout(() => {
        get().dismissNotice(id);
      }, 5000);
    },

    dismissNotice(id) {
      set((state) => ({
        notices: state.notices.filter((item) => item.id !== id),
      }));
    },

    setUiVersion(version) {
      const normalized = normalizeUiVersion(version);
      setStoredUiVersion(normalized);
      set({ uiVersion: normalized });
    },

    bumpSnapshotVersion() {
      set((state) => ({
        snapshotVersion: Math.max(Date.now(), (state.snapshotVersion || 0) + 1),
      }));
    },

    async refreshHealth() {
      try {
        const health = await api.getHealth();
        set({ health });
      } catch {
        set({ health: { status: 'degraded', database: 'error', detector_loaded: false } });
      }
    },

    async refreshCycleHistory(limit = 20) {
      try {
        const cycleHistory = await api.getCycleHistory(limit);
        set({ cycleHistory });
      } catch {
        // Keep last known history on transient network failure
      }
    },

    async refreshOverrideHistory(limit = 20) {
      try {
        const overrideHistory = await api.getOverrideHistory(limit);
        set({ overrideHistory });
      } catch {
        // Keep last known audit log on transient network failure
      }
    },

    async hydrateAuth() {
      const token = get().token;
      if (!token) {
        set({ user: null, authChecked: true });
        return null;
      }

      if (get().user) {
        set({ authChecked: true });
        return get().user;
      }

      if (authHydrationPromise) {
        return authHydrationPromise;
      }

      authHydrationPromise = api
        .getMe(token)
        .then((user) => {
          if (get().token === token) {
            set({ user, authChecked: true });
          } else {
            set({ authChecked: true });
          }
          return user;
        })
        .catch(() => {
          setStoredToken(null);
          set({ token: null, user: null, authChecked: true });
          return null;
        })
        .finally(() => {
          authHydrationPromise = null;
        });

      return authHydrationPromise;
    },

    async bootstrapDashboard() {
      get().connectWs();
      await Promise.allSettled([
        get().refreshHealth(),
        get().refreshCycleHistory(20),
        get().refreshOverrideHistory(20),
      ]);
    },

    async bootstrap() {
      await Promise.allSettled([get().hydrateAuth(), get().bootstrapDashboard()]);
    },

    connectWs() {
      clearReconnectTimer();
      wsGeneration += 1;
      const currentGen = wsGeneration;

      if (activeSocket) {
        closeSocketSafely(activeSocket);
        activeSocket = null;
      }

      set({ wsStatus: reconnectAttempt > 0 ? 'reconnecting' : 'connecting' });

      let socket;
      try {
        socket = new WebSocket(api.getCyclesWsUrl());
      } catch {
        set({ wsStatus: 'reconnecting' });
        return;
      }
      activeSocket = socket;

      socket.onopen = () => {
        if (currentGen !== wsGeneration) {
          closeSocketSafely(socket);
          return;
        }
        reconnectAttempt = 0;
        set({ wsStatus: 'connected' });
      };

      socket.onmessage = (event) => {
        if (currentGen !== wsGeneration) return;
        let msg;
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }

        if (msg.type === 'initial_state' && msg.data) {
          set({
            cycle: msg.data.cycle ?? null,
            cycleReceivedAt: msg.data.cycle ? Date.now() : null,
            activeOverride: msg.data.active_override ?? null,
            config: msg.data.config ?? null,
            snapshotVersion: Date.now(),
          });
        } else if (msg.type === 'cycle_updated' && msg.data) {
          set({
            cycle: msg.data,
            cycleReceivedAt: Date.now(),
            snapshotVersion: Date.now(),
          });
          get().refreshCycleHistory(20);
        } else if (msg.type === 'override_updated') {
          set({ activeOverride: msg.data ?? null });
          get().refreshOverrideHistory(20);
        } else if (msg.type === 'config_updated' && msg.data) {
          set({ config: msg.data });
        }
      };

      socket.onerror = () => {
        // onclose handles reconnection backoff
      };

      socket.onclose = () => {
        if (currentGen !== wsGeneration) return;
        activeSocket = null;
        set({ wsStatus: 'reconnecting' });

        const delayMs = Math.min(15000, 1000 * 2 ** reconnectAttempt);
        reconnectAttempt += 1;
        clearReconnectTimer();
        reconnectTimer = setTimeout(() => {
          if (currentGen === wsGeneration) {
            get().connectWs();
          }
        }, delayMs);
      };
    },

    disconnectWs() {
      wsGeneration += 1;
      reconnectAttempt = 0;
      clearReconnectTimer();
      if (activeSocket) {
        closeSocketSafely(activeSocket);
        activeSocket = null;
      }
    },

    async login(username, password) {
      const response = await api.login(username, password);
      setStoredToken(response.access_token);
      set({ token: response.access_token, user: response.user, authChecked: true });
      get().pushNotice('success', `Signed in as ${response.user.username} (${response.user.role}).`);
      return response.user;
    },

    logout() {
      setStoredToken(null);
      set({ token: null, user: null, authChecked: true });
      get().disconnectWs();
      get().pushNotice('info', 'Signed out.');
    },

    async triggerCycle() {
      const token = get().token;
      if (!token) {
        get().pushNotice('error', 'Sign in as an officer or admin to run a cycle.');
        return null;
      }
      set({ isRunningCycle: true });
      try {
        const cycle = await api.runCycle(token);
        set({
          cycle,
          cycleReceivedAt: Date.now(),
          snapshotVersion: Date.now(),
        });
        get().refreshCycleHistory(20);
        get().pushNotice('success', `Cycle ${cycle.cycle_id} completed.`);
        return cycle;
      } catch (err) {
        get().pushNotice('error', err.message || 'Failed to run ML cycle.');
        return null;
      } finally {
        set({ isRunningCycle: false });
      }
    },

    async submitOverride(lane, reason) {
      const token = get().token;
      if (!token) {
        get().pushNotice('error', 'Sign in to activate an emergency override.');
        return null;
      }
      set({ isSubmittingOverride: true });
      try {
        const created = await api.activateOverride(token, { lane, reason });
        set({ activeOverride: created });
        get().refreshOverrideHistory(20);
        get().pushNotice('warning', `Emergency green hold activated for ${lane.toUpperCase()}.`);
        return created;
      } catch (err) {
        get().pushNotice('error', err.message || 'Failed to activate override.');
        return null;
      } finally {
        set({ isSubmittingOverride: false });
      }
    },

    async releaseOverride() {
      const token = get().token;
      if (!token) {
        get().pushNotice('error', 'Sign in to clear the active override.');
        return false;
      }
      set({ isSubmittingOverride: true });
      try {
        const result = await api.clearOverride(token);
        set({ activeOverride: null });
        get().refreshOverrideHistory(20);
        if (result?.cleared) {
          get().pushNotice('success', 'Manual override cleared. Automatic signal cycling resumed.');
        }
        return Boolean(result?.cleared);
      } catch (err) {
        get().pushNotice('error', err.message || 'Failed to clear override.');
        return false;
      } finally {
        set({ isSubmittingOverride: false });
      }
    },

    async saveZone(lane, points) {
      const token = get().token;
      if (!token) {
        get().pushNotice('error', 'Admin sign-in required.');
        return null;
      }
      set({ isSavingConfig: true });
      try {
        const updated = await api.updateLaneZone(token, lane, points);
        set({ config: updated });
        get().pushNotice('success', `Waiting zone updated for ${lane.toUpperCase()}.`);
        return updated;
      } catch (err) {
        get().pushNotice('error', err.message || 'Failed to update waiting zone.');
        return null;
      } finally {
        set({ isSavingConfig: false });
      }
    },

    async saveTimingConfig(timingConfig) {
      const token = get().token;
      if (!token) {
        get().pushNotice('error', 'Admin sign-in required.');
        return null;
      }
      set({ isSavingConfig: true });
      try {
        const updated = await api.updateTimingConfig(token, timingConfig);
        set({ config: updated });
        get().pushNotice('success', 'Timing and PCU configuration saved.');
        return updated;
      } catch (err) {
        get().pushNotice('error', err.message || 'Failed to save timing configuration.');
        return null;
      } finally {
        set({ isSavingConfig: false });
      }
    },
  };
});
