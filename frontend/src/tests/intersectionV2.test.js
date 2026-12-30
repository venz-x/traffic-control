import { describe, expect, it } from 'vitest';
import { LANES } from '../constants/traffic';
import {
  RADAR_GEOMETRY,
  RADAR_MODES,
  computeCycleProgressPercent,
  deriveRadarBlips,
  toggleRadarMode,
} from '../lib/intersectionV2';

const SAMPLE_CYCLE = {
  junction_id: 'JUNC-01',
  cycle_id: '2026-12-25T10:00:00Z',
  cycle_seconds: 300,
  yellow_s: 4,
  all_red_s: 2,
  priority_order: ['east', 'north', 'south', 'west'],
  lanes: {
    north: {
      vehicle_counts: { bicycle: 0, car: 18, motorcycle: 10, bus: 4, truck: 0 },
      pcu_score: 35.0,
      green_s: 93,
      phase_total_s: 99,
      clamped: null,
    },
    south: {
      vehicle_counts: { bicycle: 0, car: 10, motorcycle: 6, bus: 1, truck: 1 },
      pcu_score: 19.5,
      green_s: 52,
      phase_total_s: 58,
      clamped: null,
    },
    east: {
      vehicle_counts: { bicycle: 0, car: 24, motorcycle: 12, bus: 2, truck: 2 },
      pcu_score: 43.0,
      green_s: 115,
      phase_total_s: 121,
      clamped: null,
    },
    west: {
      vehicle_counts: { bicycle: 0, car: 4, motorcycle: 4, bus: 0, truck: 0 },
      pcu_score: 6.0,
      green_s: 16,
      phase_total_s: 22,
      clamped: null,
    },
  },
};

describe('toggleRadarMode', () => {
  it('switches cleanly between live and static modes', () => {
    expect(RADAR_MODES).toEqual(['live', 'static']);
    expect(toggleRadarMode('live')).toBe('static');
    expect(toggleRadarMode('static')).toBe('live');
  });

  it('defaults invalid or missing values safely to live', () => {
    expect(toggleRadarMode(null)).toBe('live');
    expect(toggleRadarMode(undefined)).toBe('live');
    expect(toggleRadarMode('paused')).toBe('live');
  });
});

describe('computeCycleProgressPercent', () => {
  it('computes accurate percentage for normal elapsed/total inputs', () => {
    expect(computeCycleProgressPercent(0, 300)).toBe(0);
    expect(computeCycleProgressPercent(150, 300)).toBe(50);
    expect(computeCycleProgressPercent(300, 300)).toBe(100);
    expect(computeCycleProgressPercent(3, 84)).toBe(3.6);
  });

  it('clamps overflow and negative elapsed safely to [0, 100]', () => {
    expect(computeCycleProgressPercent(420, 300)).toBe(100);
    expect(computeCycleProgressPercent(-15, 300)).toBe(0);
  });

  it('guards against zero, negative, NaN, and non-finite totals', () => {
    expect(computeCycleProgressPercent(10, 0)).toBe(0);
    expect(computeCycleProgressPercent(10, -100)).toBe(0);
    expect(computeCycleProgressPercent(10, Number.NaN)).toBe(0);
    expect(computeCycleProgressPercent(Number.NaN, 300)).toBe(0);
    expect(computeCycleProgressPercent(50, Number.POSITIVE_INFINITY)).toBe(0);
  });
});

describe('deriveRadarBlips', () => {
  it('returns safe standby blips inside radar bounds when cycle is missing', () => {
    const blips = deriveRadarBlips({ cycle: null, signalState: null, activeOverride: null });
    expect(blips).toHaveLength(LANES.length);
    for (const blip of blips) {
      expect(blip.tone).toBe('idle');
      expect(blip.isStandby).toBe(true);
      const dist = Math.hypot(blip.x - RADAR_GEOMETRY.center, blip.y - RADAR_GEOMETRY.center);
      expect(dist).toBeGreaterThan(RADAR_GEOMETRY.innerRadius);
      expect(dist).toBeLessThan(RADAR_GEOMETRY.outerRadius);
    }
  });

  it('places N/S/E/W blips in their canonical directional quadrants within bounds', () => {
    const blips = deriveRadarBlips({
      cycle: SAMPLE_CYCLE,
      signalState: {
        activeLane: 'east',
        phase: 'green',
        laneStates: { north: 'red', south: 'red', east: 'green', west: 'red' },
      },
      activeOverride: null,
    });

    const byLane = Object.fromEntries(blips.map((b) => [b.lane, b]));
    expect(byLane.north.y).toBeLessThan(RADAR_GEOMETRY.center);
    expect(byLane.south.y).toBeGreaterThan(RADAR_GEOMETRY.center);
    expect(byLane.east.x).toBeGreaterThan(RADAR_GEOMETRY.center);
    expect(byLane.west.x).toBeLessThan(RADAR_GEOMETRY.center);

    for (const blip of blips) {
      const dist = Math.hypot(blip.x - RADAR_GEOMETRY.center, blip.y - RADAR_GEOMETRY.center);
      expect(dist).toBeGreaterThanOrEqual(RADAR_GEOMETRY.minBlipRadius - 0.5);
      expect(dist).toBeLessThanOrEqual(RADAR_GEOMETRY.maxBlipRadius + 0.5);
      expect(dist).toBeGreaterThan(RADAR_GEOMETRY.innerRadius);
      expect(dist).toBeLessThan(RADAR_GEOMETRY.outerRadius);
    }

    // Heavier east (43 PCU) sits strictly closer to inner ring than lighter west (6 PCU)
    expect(byLane.east.radius).toBeLessThan(byLane.west.radius);
  });

  it('differentiates active green, high-PCU amber, and lighter cyan waiting approaches', () => {
    const blips = deriveRadarBlips({
      cycle: SAMPLE_CYCLE,
      signalState: {
        activeLane: 'east',
        phase: 'green',
        laneStates: { north: 'red', south: 'red', east: 'green', west: 'red' },
      },
      activeOverride: null,
    });

    const tones = Object.fromEntries(blips.map((b) => [b.lane, b.tone]));
    expect(tones.east).toBe('active');
    expect(tones.north).toBe('amber'); // 35.0 PCU high-load waiting approach
    expect(tones.south).toBe('cyan'); // 19.5 PCU lighter waiting approach
    expect(tones.west).toBe('cyan'); // 6.0 PCU lighter waiting approach
  });

  it('gives active manual override lane priority over auto signal state', () => {
    const blips = deriveRadarBlips({
      cycle: SAMPLE_CYCLE,
      signalState: {
        activeLane: 'east',
        phase: 'green',
        laneStates: { north: 'red', south: 'red', east: 'green', west: 'red' },
      },
      activeOverride: { active: true, lane: 'west' },
    });

    const tones = Object.fromEntries(blips.map((b) => [b.lane, b.tone]));
    expect(tones.west).toBe('active');
    expect(tones.east).toBe('amber'); // highest PCU now waiting under west override
    expect(tones.north).toBe('amber');
    expect(tones.south).toBe('cyan');
  });

  it('is strictly deterministic across repeated invocations', () => {
    const input = {
      cycle: SAMPLE_CYCLE,
      signalState: {
        activeLane: 'north',
        phase: 'green',
        laneStates: { north: 'green', south: 'red', east: 'red', west: 'red' },
      },
      activeOverride: null,
    };
    expect(deriveRadarBlips(input)).toEqual(deriveRadarBlips(input));
  });
});
