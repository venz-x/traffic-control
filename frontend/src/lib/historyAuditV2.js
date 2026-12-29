/**
 * Pure UI state helpers for the V2 Cycle History & Override Audit Log module.
 */

export const AUDIT_TABS = Object.freeze({
  CYCLES: 'cycles',
  OVERRIDES: 'overrides',
});

export const PIPE_MODES = Object.freeze(['live', 'static']);

/**
 * Toggle between the Cycle History and Override Audit Log tabs.
 * Defaults unknown or missing values safely to 'cycles'.
 */
export function toggleAuditTab(currentTab) {
  if (currentTab === AUDIT_TABS.CYCLES) {
    return AUDIT_TABS.OVERRIDES;
  }
  return AUDIT_TABS.CYCLES;
}

/**
 * Resolve which cycle record's breakdown drawer should be expanded.
 * Uses the exact `id` key field from cycleHistory records.
 */
export function resolveExpandedCycleId({ cycles, selectedCycleId, isExpanded } = {}) {
  if (!isExpanded || !Array.isArray(cycles) || cycles.length === 0) {
    return null;
  }

  if (selectedCycleId != null) {
    const match = cycles.find((item) => item?.id === selectedCycleId);
    if (match) {
      return match.id;
    }
  }

  return cycles[0]?.id ?? null;
}

/**
 * Toggle under-chassis conduit pipe animation mode between 'live' and 'static'.
 * Defaults unknown or missing values safely to 'live'.
 */
export function togglePipeMode(currentMode) {
  if (currentMode === 'live') {
    return 'static';
  }
  return 'live';
}
