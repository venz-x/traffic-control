export const UI_VERSION_STORAGE_KEY = 'greenwave_ui_version';
export const DEFAULT_UI_VERSION = 'v1';
export const VALID_UI_VERSIONS = Object.freeze(['v1', 'v2']);

/**
 * Normalize any stored or caller-supplied UI version to a valid literal ('v1' | 'v2').
 * Any missing, unknown, or corrupted value falls back safely to 'v1'.
 */
export function normalizeUiVersion(value) {
  return value === 'v2' ? 'v2' : DEFAULT_UI_VERSION;
}

function resolveDefaultStorage() {
  return typeof localStorage !== 'undefined' ? localStorage : null;
}

export function getStoredUiVersion(storage) {
  try {
    const target = storage === undefined ? resolveDefaultStorage() : storage;
    if (!target || typeof target.getItem !== 'function') {
      return DEFAULT_UI_VERSION;
    }
    return normalizeUiVersion(target.getItem(UI_VERSION_STORAGE_KEY));
  } catch {
    return DEFAULT_UI_VERSION;
  }
}

export function setStoredUiVersion(version, storage) {
  const normalized = normalizeUiVersion(version);
  try {
    const target = storage === undefined ? resolveDefaultStorage() : storage;
    if (target && typeof target.setItem === 'function') {
      target.setItem(UI_VERSION_STORAGE_KEY, normalized);
    }
  } catch {
    // Ignore storage unavailability in restricted browser contexts
  }
  return normalized;
}
