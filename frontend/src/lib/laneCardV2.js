/**
 * Pure UI state helpers for the V2 4-lane hardware telemetry cards.
 */

export const CARD_V2_STATES = Object.freeze({
  NORMAL: 'normal',
  OVERRIDE: 'override',
  ERROR: 'error',
});

export const DISPLAY_MODES = Object.freeze(['STD', 'PCU', 'PHASE']);

export const TRACE_MODES = Object.freeze(['live', 'static', 'off']);

export const LANE_MODULE_CODES = Object.freeze({
  north: 'CAM-01',
  south: 'CAM-02',
  east: 'CAM-03',
  west: 'CAM-04',
});

export const LANE_CHASSIS_IDS = Object.freeze({
  north: 'GW-S01',
  south: 'GW-S02',
  east: 'GW-S03',
  west: 'GW-S04',
});

/**
 * Derive a V2 lane card's visual/PCB trace state.
 * Camera error takes highest precedence, followed by active override on this lane.
 */
export function deriveLaneCardV2State({ cameraStatus, activeOverride, lane }) {
  if (cameraStatus === 'error') {
    return CARD_V2_STATES.ERROR;
  }
  if (Boolean(activeOverride?.active && activeOverride.lane === lane)) {
    return CARD_V2_STATES.OVERRIDE;
  }
  return CARD_V2_STATES.NORMAL;
}

/**
 * Cycle the local OLED display emphasis mode: STD -> PCU -> PHASE -> STD.
 */
export function cycleDisplayMode(currentMode) {
  const idx = DISPLAY_MODES.indexOf(currentMode);
  if (idx === -1) {
    return DISPLAY_MODES[0];
  }
  return DISPLAY_MODES[(idx + 1) % DISPLAY_MODES.length];
}

/**
 * Format read-only clamp status keycap metadata from backend lane data.
 */
export function getClampDisplay(clamped) {
  if (clamped === 'min') {
    return { label: 'CLAMP: MIN', isClamped: true };
  }
  if (clamped === 'max') {
    return { label: 'CLAMP: MAX', isClamped: true };
  }
  return { label: 'ADAPTIVE', isClamped: false };
}
