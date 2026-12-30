import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LED_SEGMENTS,
  MAX_CLIP_UPLOAD_BYTES,
  MAX_PCU_WEIGHT,
  clampNormalizedCoord,
  computePcuComparator,
  formatClipFileSize,
  segmentToPcuWeight,
  summarizeClipReadiness,
  validateClipUploadFile,
} from '../lib/adminConfigV2';

describe('computePcuComparator', () => {
  it('computes comparative LED levels and tiers for default PCU weights', () => {
    const result = computePcuComparator({
      bicycle: 0.2,
      car: 1.0,
      motorcycle: 0.5,
      bus: 3.0,
      truck: 3.5,
    });

    expect(result.bicycle).toEqual({ value: 0.2, litSegments: 1, tier: 'low' });
    expect(result.motorcycle).toEqual({ value: 0.5, litSegments: 1, tier: 'low' });
    expect(result.car).toEqual({ value: 1.0, litSegments: 2, tier: 'mid' });
    expect(result.bus).toEqual({ value: 3.0, litSegments: 7, tier: 'high' });
    expect(result.truck).toEqual({
      value: 3.5,
      litSegments: DEFAULT_LED_SEGMENTS,
      tier: 'high',
    });
  });

  it('re-scales proportionally and updates color tiers when a custom peak is entered', () => {
    const result = computePcuComparator({
      bicycle: 0.2,
      car: 1.0,
      motorcycle: 0.5,
      bus: 5.0,
      truck: 3.5,
    });

    expect(result.bus).toEqual({
      value: 5.0,
      litSegments: DEFAULT_LED_SEGMENTS,
      tier: 'high',
    });
    expect(result.truck).toEqual({ value: 3.5, litSegments: 6, tier: 'mid' });
    expect(result.car).toEqual({ value: 1.0, litSegments: 2, tier: 'low' });
    expect(result.bicycle.litSegments).toBeGreaterThanOrEqual(1);
    expect(result.bicycle.tier).toBe('low');
    expect(result.motorcycle.tier).toBe('low');
  });

  it('falls back safely to balanced low tier with zero NaN when all 5 weights are equal', () => {
    const equalPositive = computePcuComparator({
      bicycle: 1.5,
      car: 1.5,
      motorcycle: 1.5,
      bus: 1.5,
      truck: 1.5,
    });

    for (const channel of Object.values(equalPositive)) {
      expect(channel.value).toBe(1.5);
      expect(channel.litSegments).toBe(DEFAULT_LED_SEGMENTS);
      expect(channel.tier).toBe('low');
    }

    const allZero = computePcuComparator({
      bicycle: 0,
      car: 0,
      motorcycle: 0,
      bus: 0,
      truck: 0,
    });

    for (const channel of Object.values(allZero)) {
      expect(channel.value).toBe(0);
      expect(channel.litSegments).toBe(0);
      expect(channel.tier).toBe('low');
    }
  });

  it('sanitizes invalid, negative, empty-string, and missing values safely', () => {
    const result = computePcuComparator({
      bicycle: '',
      car: -2,
      motorcycle: Number.NaN,
      bus: '2.0',
      truck: undefined,
    });

    expect(result.bicycle).toEqual({ value: 0, litSegments: 0, tier: 'low' });
    expect(result.car).toEqual({ value: 0, litSegments: 0, tier: 'low' });
    expect(result.motorcycle).toEqual({ value: 0, litSegments: 0, tier: 'low' });
    expect(result.truck).toEqual({ value: 0, litSegments: 0, tier: 'low' });
    expect(result.bus).toEqual({
      value: 2.0,
      litSegments: DEFAULT_LED_SEGMENTS,
      tier: 'high',
    });
  });

  it('orders tiers strictly from low to mid to high across an even spread', () => {
    const result = computePcuComparator(
      {
        bicycle: 1,
        motorcycle: 2,
        car: 3,
        bus: 4,
        truck: 5,
      },
      10
    );

    expect(result.bicycle.tier).toBe('low');
    expect(result.motorcycle.tier).toBe('mid');
    expect(result.car.tier).toBe('mid');
    expect(result.bus.tier).toBe('high');
    expect(result.truck.tier).toBe('high');
    expect(result.truck.litSegments).toBe(10);
    expect(result.bicycle.litSegments).toBe(2);
  });
});

describe('segmentToPcuWeight', () => {
  it('maps 1-based LED segments to clean 1-decimal PCU weights', () => {
    expect(segmentToPcuWeight(8, 8, 3.5)).toBe(3.5);
    expect(segmentToPcuWeight(4, 8, 3.5)).toBe(1.8);
    expect(segmentToPcuWeight(1, 8, 3.5)).toBe(0.4);
    expect(segmentToPcuWeight(8, 8, 5.0)).toBe(5.0);
    expect(segmentToPcuWeight(4, 8, 5.0)).toBe(2.5);
  });

  it('clamps out-of-range segment indices and bounds safely', () => {
    expect(segmentToPcuWeight(0, 8, 4.0)).toBe(0.5);
    expect(segmentToPcuWeight(-3, 8, 4.0)).toBe(0.5);
    expect(segmentToPcuWeight(99, 8, 4.0)).toBe(4.0);
    expect(segmentToPcuWeight(1, 8, 0.2)).toBe(0.1);
    expect(segmentToPcuWeight(4, 8, 0)).toBe(2.0);
    expect(segmentToPcuWeight(8, 8, 999)).toBe(MAX_PCU_WEIGHT);
  });
});

describe('clampNormalizedCoord', () => {
  it('clamps coordinates to [0, 1] and rounds to 4 decimal places', () => {
    expect(clampNormalizedCoord(-0.25)).toBe(0);
    expect(clampNormalizedCoord(1.75)).toBe(1);
    expect(clampNormalizedCoord(0.123456)).toBe(0.1235);
    expect(clampNormalizedCoord(Number.NaN)).toBe(0);
  });
});

describe('formatClipFileSize', () => {
  it('formats zero, bytes, kilobytes, and megabytes cleanly', () => {
    expect(formatClipFileSize(0)).toBe('0 B');
    expect(formatClipFileSize(-12)).toBe('0 B');
    expect(formatClipFileSize(Number.NaN)).toBe('0 B');
    expect(formatClipFileSize(512)).toBe('512 B');
    expect(formatClipFileSize(612 * 1024)).toBe('612 KB');
    expect(formatClipFileSize(Math.round(4.2 * 1024 * 1024))).toBe('4.2 MB');
  });
});

describe('validateClipUploadFile', () => {
  it('accepts valid non-empty .mp4 files up to the 100 MB cap (case-insensitive)', () => {
    expect(
      validateClipUploadFile({ name: 'north_feed.mp4', size: 1024 * 540 })
    ).toEqual({ valid: true, error: null });
    expect(
      validateClipUploadFile({ name: 'SOUTH_CAM.MP4', size: MAX_CLIP_UPLOAD_BYTES })
    ).toEqual({ valid: true, error: null });
  });

  it('rejects missing, non-mp4, empty, and oversized files with clear messages', () => {
    expect(validateClipUploadFile(null).valid).toBe(false);
    expect(
      validateClipUploadFile({ name: 'clip.avi', size: 4096 })
    ).toMatchObject({ valid: false });
    expect(
      validateClipUploadFile({ name: 'empty.mp4', size: 0 })
    ).toMatchObject({ valid: false });
    expect(
      validateClipUploadFile({
        name: 'oversized.mp4',
        size: MAX_CLIP_UPLOAD_BYTES + 1,
      })
    ).toMatchObject({ valid: false });
  });
});

describe('summarizeClipReadiness', () => {
  it('counts loaded clips strictly across canonical 4 lanes', () => {
    expect(summarizeClipReadiness(null)).toEqual({
      loadedCount: 0,
      totalCount: 4,
      allLoaded: false,
    });

    expect(
      summarizeClipReadiness({
        north: { present: true },
        south: { present: false },
        east: { present: true },
        west: { present: false },
        diagonal: { present: true },
      })
    ).toEqual({
      loadedCount: 2,
      totalCount: 4,
      allLoaded: false,
    });

    expect(
      summarizeClipReadiness({
        north: { present: true },
        south: { present: true },
        east: { present: true },
        west: { present: true },
      })
    ).toEqual({
      loadedCount: 4,
      totalCount: 4,
      allLoaded: true,
    });
  });
});
