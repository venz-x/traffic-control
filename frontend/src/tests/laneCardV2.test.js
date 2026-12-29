import { describe, expect, it } from 'vitest';
import {
  DEFAULT_UI_VERSION,
  UI_VERSION_STORAGE_KEY,
  getStoredUiVersion,
  normalizeUiVersion,
  setStoredUiVersion,
} from '../lib/uiVersion';
import {
  CARD_V2_STATES,
  cycleDisplayMode,
  deriveLaneCardV2State,
  getClampDisplay,
} from '../lib/laneCardV2';

function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
  };
}

describe('uiVersion persistence and validation', () => {
  it('accepts valid v1 and v2 values and defaults invalid or missing values to v1', () => {
    expect(normalizeUiVersion('v1')).toBe('v1');
    expect(normalizeUiVersion('v2')).toBe('v2');
    expect(normalizeUiVersion(null)).toBe(DEFAULT_UI_VERSION);
    expect(normalizeUiVersion(undefined)).toBe(DEFAULT_UI_VERSION);
    expect(normalizeUiVersion('')).toBe(DEFAULT_UI_VERSION);
    expect(normalizeUiVersion('v3')).toBe(DEFAULT_UI_VERSION);
    expect(normalizeUiVersion('V2')).toBe(DEFAULT_UI_VERSION);
    expect(normalizeUiVersion({ version: 'v2' })).toBe(DEFAULT_UI_VERSION);
  });

  it('reads and writes validated versions safely via storage', () => {
    const emptyStorage = createMemoryStorage();
    expect(getStoredUiVersion(emptyStorage)).toBe('v1');

    const corruptedStorage = createMemoryStorage({
      [UI_VERSION_STORAGE_KEY]: 'corrupted-json',
    });
    expect(getStoredUiVersion(corruptedStorage)).toBe('v1');

    expect(setStoredUiVersion('v2', emptyStorage)).toBe('v2');
    expect(getStoredUiVersion(emptyStorage)).toBe('v2');

    expect(setStoredUiVersion('invalid', emptyStorage)).toBe('v1');
    expect(getStoredUiVersion(emptyStorage)).toBe('v1');
  });

  it('falls back safely to v1 when storage throws', () => {
    const brokenStorage = {
      getItem() {
        throw new Error('SecurityError');
      },
      setItem() {
        throw new Error('QuotaExceededError');
      },
    };
    expect(getStoredUiVersion(brokenStorage)).toBe('v1');
    expect(setStoredUiVersion('v2', brokenStorage)).toBe('v2');
  });
});

describe('deriveLaneCardV2State', () => {
  it('returns error when cameraStatus is error, overriding active override on the same lane', () => {
    expect(
      deriveLaneCardV2State({
        cameraStatus: 'error',
        activeOverride: { active: true, lane: 'north', reason: 'Emergency' },
        lane: 'north',
      })
    ).toBe(CARD_V2_STATES.ERROR);

    expect(
      deriveLaneCardV2State({
        cameraStatus: 'error',
        activeOverride: null,
        lane: 'west',
      })
    ).toBe(CARD_V2_STATES.ERROR);
  });

  it('returns override when activeOverride targets this lane and camera is not in error', () => {
    expect(
      deriveLaneCardV2State({
        cameraStatus: 'ok',
        activeOverride: { active: true, lane: 'south', reason: 'Ambulance' },
        lane: 'south',
      })
    ).toBe(CARD_V2_STATES.OVERRIDE);

    expect(
      deriveLaneCardV2State({
        cameraStatus: null,
        activeOverride: { active: true, lane: 'east', reason: 'VIP' },
        lane: 'east',
      })
    ).toBe(CARD_V2_STATES.OVERRIDE);
  });

  it('returns normal when override is inactive, targets another lane, or no override is set', () => {
    expect(
      deriveLaneCardV2State({
        cameraStatus: 'ok',
        activeOverride: { active: true, lane: 'south', reason: 'Ambulance' },
        lane: 'north',
      })
    ).toBe(CARD_V2_STATES.NORMAL);

    expect(
      deriveLaneCardV2State({
        cameraStatus: 'ok',
        activeOverride: { active: false, lane: 'north', reason: 'Cleared' },
        lane: 'north',
      })
    ).toBe(CARD_V2_STATES.NORMAL);

    expect(
      deriveLaneCardV2State({
        cameraStatus: null,
        activeOverride: null,
        lane: 'west',
      })
    ).toBe(CARD_V2_STATES.NORMAL);
  });
});

describe('cycleDisplayMode and getClampDisplay', () => {
  it('cycles STD -> PCU -> PHASE -> STD and falls back to STD on unknown input', () => {
    expect(cycleDisplayMode('STD')).toBe('PCU');
    expect(cycleDisplayMode('PCU')).toBe('PHASE');
    expect(cycleDisplayMode('PHASE')).toBe('STD');
    expect(cycleDisplayMode('UNKNOWN')).toBe('STD');
    expect(cycleDisplayMode(null)).toBe('STD');
  });

  it('formats read-only clamp status accurately', () => {
    expect(getClampDisplay('min')).toEqual({ label: 'CLAMP: MIN', isClamped: true });
    expect(getClampDisplay('max')).toEqual({ label: 'CLAMP: MAX', isClamped: true });
    expect(getClampDisplay(null)).toEqual({ label: 'ADAPTIVE', isClamped: false });
  });
});
