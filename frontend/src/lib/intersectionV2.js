/**
 * Pure UI and radar telemetry helpers for the V2 Live 4-Way Intersection module.
 */

import { LANES } from '../constants/traffic';
import { sumVehicleCounts } from './signalTimeline';

export const RADAR_MODES = Object.freeze(['live', 'static']);

export const RADAR_GEOMETRY = Object.freeze({
  size: 220,
  center: 110,
  outerRadius: 84,
  midRadius: 56,
  innerRadius: 28,
  minBlipRadius: 40,
  maxBlipRadius: 70,
  standbyRadius: 54,
});

// Deterministic SVG angles (degrees, 0 = East, 90 = South, 180 = West, -90 = North)
// slightly offset from cardinal crosshairs so blips never sit directly on axis lines.
const QUADRANT_ANGLES = Object.freeze({
  north: -74,
  south: 106,
  east: 16,
  west: 164,
});

function toRadarPoint(angleDeg, radius) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: Math.round((RADAR_GEOMETRY.center + Math.cos(rad) * radius) * 10) / 10,
    y: Math.round((RADAR_GEOMETRY.center + Math.sin(rad) * radius) * 10) / 10,
  };
}

/**
 * Toggle radar & timer particle animation mode between 'live' and 'static'.
 * Defaults unknown or missing values safely to 'live'.
 */
export function toggleRadarMode(currentMode) {
  if (currentMode === 'live') {
    return 'static';
  }
  return 'live';
}

/**
 * Compute clamped cycle progress percentage in [0, 100].
 * Guards against zero, negative, or non-finite totals/elapsed values.
 */
export function computeCycleProgressPercent(elapsedSeconds, totalSeconds) {
  const total = Number(totalSeconds);
  const elapsed = Number(elapsedSeconds);
  if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(elapsed) || elapsed <= 0) {
    return 0;
  }
  const raw = (elapsed / total) * 100;
  const clamped = Math.max(0, Math.min(100, raw));
  return Math.round(clamped * 10) / 10;
}

/**
 * Map canonical LANES into deterministic radar SVG blips with PCU-weighted radius
 * and semantic visual tone ('active' | 'amber' | 'cyan' | 'idle').
 *
 * Safely returns standby ('idle') blips when cycle telemetry is missing.
 */
export function deriveRadarBlips({ cycle, signalState, activeOverride } = {}) {
  const overrideLane =
    activeOverride && activeOverride.active && LANES.includes(activeOverride.lane)
      ? activeOverride.lane
      : null;

  if (!cycle || !cycle.lanes) {
    return LANES.map((lane) => {
      const { x, y } = toRadarPoint(QUADRANT_ANGLES[lane], RADAR_GEOMETRY.standbyRadius);
      return {
        lane,
        x,
        y,
        radius: RADAR_GEOMETRY.standbyRadius,
        pcu: 0,
        vehicles: 0,
        tone: overrideLane === lane ? 'active' : 'idle',
        isStandby: true,
      };
    });
  }

  const pcuByLane = {};
  let maxPcu = 0;

  for (const lane of LANES) {
    const rawPcu = Number(cycle.lanes[lane]?.pcu_score);
    const pcu = Number.isFinite(rawPcu) && rawPcu > 0 ? rawPcu : 0;
    pcuByLane[lane] = pcu;
    if (pcu > maxPcu) {
      maxPcu = pcu;
    }
  }

  const radiusSpan = RADAR_GEOMETRY.maxBlipRadius - RADAR_GEOMETRY.minBlipRadius;

  return LANES.map((lane) => {
    const laneData = cycle.lanes[lane];
    const pcu = pcuByLane[lane];
    const vehicles = sumVehicleCounts(laneData?.vehicle_counts);

    // Heavier approaches sit closer to the active inner tracking band,
    // staying strictly between innerRadius (28) and outerRadius (84).
    const loadRatio = maxPcu > 0 ? Math.max(0, Math.min(1, pcu / maxPcu)) : 0.5;
    const radius =
      Math.round((RADAR_GEOMETRY.maxBlipRadius - loadRatio * radiusSpan) * 10) / 10;
    const { x, y } = toRadarPoint(QUADRANT_ANGLES[lane], radius);

    const isAutoGreen =
      !overrideLane &&
      (signalState?.laneStates?.[lane] === 'green' ||
        (signalState?.activeLane === lane && signalState?.phase === 'green'));
    const isAutoYellow =
      !overrideLane &&
      (signalState?.laneStates?.[lane] === 'yellow' ||
        (signalState?.activeLane === lane && signalState?.phase === 'yellow'));

    let tone;
    if (overrideLane === lane || isAutoGreen) {
      tone = 'active';
    } else if (isAutoYellow) {
      tone = 'amber';
    } else if (pcu <= 0) {
      tone = 'idle';
    } else if (pcu >= 20 || (maxPcu >= 4 && pcu >= maxPcu * 0.65)) {
      tone = 'amber';
    } else {
      tone = 'cyan';
    }

    return {
      lane,
      x,
      y,
      radius,
      pcu,
      vehicles,
      tone,
      isStandby: false,
    };
  });
}
