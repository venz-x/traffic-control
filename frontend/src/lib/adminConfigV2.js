import { VEHICLE_LABELS } from '../constants/traffic';

/**
 * Pure, deterministic helpers for the V2 Junction Configuration panel.
 */

export const DEFAULT_LED_SEGMENTS = 8;
export const DEFAULT_PCU_SCALE_MAX = 4.0;
export const MAX_PCU_WEIGHT = 20.0;

const LOW_TIER_MAX_RATIO = 0.22;
const HIGH_TIER_MIN_RATIO = 0.75;

/**
 * Clamp a normalized canvas coordinate to [0, 1] rounded to 4 decimal places.
 */
export function clampNormalizedCoord(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return 0;
  }
  const clamped = Math.max(0, Math.min(1, num));
  return Math.round(clamped * 10000) / 10000;
}

/**
 * Sanitize a raw PCU weight input into a non-negative finite number.
 */
export function sanitizePcuWeight(rawValue) {
  if (rawValue === '' || rawValue === null || rawValue === undefined) {
    return 0;
  }
  const num = Number(rawValue);
  if (!Number.isFinite(num) || num < 0) {
    return 0;
  }
  return num;
}

/**
 * Compute per-vehicle LED meter fill and comparative color tiers across all 5 classes.
 *
 * Returns an object keyed by canonical VEHICLE_LABELS:
 *   { [label]: { value: number, litSegments: number, tier: 'low' | 'mid' | 'high' } }
 */
export function computePcuComparator(weights, totalSegments = DEFAULT_LED_SEGMENTS) {
  const segments =
    Number.isInteger(totalSegments) && totalSegments > 0
      ? totalSegments
      : DEFAULT_LED_SEGMENTS;

  const sanitized = {};
  let min = Infinity;
  let max = -Infinity;

  for (const label of VEHICLE_LABELS) {
    const val = sanitizePcuWeight(weights?.[label]);
    sanitized[label] = val;
    if (val < min) min = val;
    if (val > max) max = val;
  }

  const span = max - min;
  const result = {};

  for (const label of VEHICLE_LABELS) {
    const value = sanitized[label];

    let litSegments = 0;
    if (value > 0 && max > 0) {
      litSegments = Math.max(
        1,
        Math.min(segments, Math.round((value / max) * segments))
      );
    }

    let tier = 'low';
    if (span > 0) {
      const ratio = (value - min) / span;
      if (ratio >= HIGH_TIER_MIN_RATIO) {
        tier = 'high';
      } else if (ratio > LOW_TIER_MAX_RATIO) {
        tier = 'mid';
      } else {
        tier = 'low';
      }
    }

    result[label] = { value, litSegments, tier };
  }

  return result;
}

/**
 * Convert a clicked 1-based LED segment (1..totalSegments) into a clean
 * rounded positive PCU weight scaled to scaleMax.
 */
export function segmentToPcuWeight(
  segmentIndex,
  totalSegments = DEFAULT_LED_SEGMENTS,
  scaleMax = DEFAULT_PCU_SCALE_MAX
) {
  const segments =
    Number.isInteger(totalSegments) && totalSegments > 0
      ? totalSegments
      : DEFAULT_LED_SEGMENTS;

  const parsedScale = Number(scaleMax);
  const safeScale =
    Number.isFinite(parsedScale) && parsedScale > 0
      ? Math.min(MAX_PCU_WEIGHT, parsedScale)
      : DEFAULT_PCU_SCALE_MAX;

  const parsedSeg = Number(segmentIndex);
  const clampedSeg = Number.isFinite(parsedSeg)
    ? Math.max(1, Math.min(segments, Math.round(parsedSeg)))
    : 1;

  const raw = (clampedSeg / segments) * safeScale;
  const rounded = Math.round(raw * 10) / 10;

  return Math.max(0.1, Math.min(MAX_PCU_WEIGHT, rounded));
}
