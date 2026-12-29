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

function clearReconnectTimer() {
  if (reconnectTimer !== null) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

export const useTrafficStore = create((set, get) => {
  setUnauthorizedHandler(() => {
    const hadSession = Boolean(get().token || get().user);
    set({ token: null, user: null });
    if (hadSession) {
      get().pushNotice('warning', 'Session expired. Please sign in again.');
    }
  });

  return {
    health: null,
    user: null,
    token: getStoredToken(),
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

    async bootstrap() {
      const token = get().token;
      const tasks = [
        get().refreshHealth(),
        get().refreshCycleHistory(20),
        get().refreshOverrideHistory(20),
      ];

      if (token) {
        tasks.push(
          api
            .getMe(token)
            .then((user) => set({ user }))
            .catch(() => {
              setStoredToken(null);
              set({ token: null, user: null });
            })
        );
      }

      get().connectWs();
      await Promise.allSettled(tasks);
    },

    connectWs() {
      clearReconnectTimer();
      wsGeneration += 1;
      const currentGen = wsGeneration;

      if (activeSocket) {
        try {
          activeSocket.close();
        } catch {
          // Ignore close errors on stale sockets
        }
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
          socket.close();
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
      clearReconnectTimer();
      if (activeSocket) {
        try {
          activeSocket.close();
        } catch {
          // Ignore close errors during unmount
        }
        activeSocket = null;
      }
    },

    async login(username, password) {
      const response = await api.login(username, password);
      setStoredToken(response.access_token);
      set({ token: response.access_token, user: response.user });
      get().pushNotice('success', `Signed in as ${response.user.username} (${response.user.role}).`);
      return response.user;
    },

    logout() {
      setStoredToken(null);
      set({ token: null, user: null });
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
