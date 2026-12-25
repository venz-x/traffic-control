import { describe, expect, it } from 'vitest';
import {
  computeGreenPoolPreview,
  computeSignalState,
  sumCyclePcu,
  sumVehicleCounts,
} from '../lib/signalTimeline';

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
  data_quality: {
    avg_detection_confidence: 0.81,
    camera_status: { north: 'ok', south: 'ok', east: 'ok', west: 'ok' },
    fallback_mode: false,
  },
};

describe('computeSignalState', () => {
  it('returns idle state when no cycle is loaded', () => {
    const state = computeSignalState(null, null, 0);
    expect(state.mode).toBe('idle');
    expect(state.laneStates).toEqual({
      north: 'off',
      south: 'off',
      east: 'off',
      west: 'off',
    });
  });

  it('progresses through green, yellow, all_red, and next lane in priority_order', () => {
    // t=0: East green (115s remaining)
    const start = computeSignalState(SAMPLE_CYCLE, null, 0);
    expect(start.mode).toBe('auto');
    expect(start.activeLane).toBe('east');
    expect(start.phase).toBe('green');
    expect(start.phaseRemaining).toBe(115);
    expect(start.laneStates).toEqual({
      north: 'red',
      south: 'red',
      east: 'green',
      west: 'red',
    });

    // t=115: East yellow (4s remaining)
    const yellow = computeSignalState(SAMPLE_CYCLE, null, 115);
    expect(yellow.activeLane).toBe('east');
    expect(yellow.phase).toBe('yellow');
    expect(yellow.phaseRemaining).toBe(4);
    expect(yellow.laneStates.east).toBe('yellow');

    // t=119: All-red safety clearance (2s remaining, all 4 lanes red)
    const allRed = computeSignalState(SAMPLE_CYCLE, null, 119);
    expect(allRed.activeLane).toBe('east');
    expect(allRed.phase).toBe('all_red');
    expect(allRed.phaseRemaining).toBe(2);
    expect(allRed.laneStates).toEqual({
      north: 'red',
      south: 'red',
      east: 'red',
      west: 'red',
    });

    // t=121: North green starts (93s remaining)
    const nextLane = computeSignalState(SAMPLE_CYCLE, null, 121);
    expect(nextLane.activeLane).toBe('north');
    expect(nextLane.phase).toBe('green');
    expect(nextLane.phaseRemaining).toBe(93);
    expect(nextLane.laneStates.north).toBe('green');

    // t=300: Wraps cleanly back to East green
    const wrapped = computeSignalState(SAMPLE_CYCLE, null, 300);
    expect(wrapped.activeLane).toBe('east');
    expect(wrapped.phase).toBe('green');
    expect(wrapped.phaseRemaining).toBe(115);
  });

  it('locks overridden lane to green and all others to red during override hold', () => {
    const state = computeSignalState(
      SAMPLE_CYCLE,
      { active: true, lane: 'south', reason: 'Ambulance' },
      50
    );
    expect(state.mode).toBe('override');
    expect(state.activeLane).toBe('south');
    expect(state.laneStates).toEqual({
      north: 'red',
      south: 'green',
      east: 'red',
      west: 'red',
    });
  });
});

describe('computeGreenPoolPreview and summary helpers', () => {
  it('validates Section 5 green-pool bounds accurately', () => {
    const valid = computeGreenPoolPreview({
      cycle_seconds: 300,
      yellow_s: 4,
      all_red_s: 2,
      min_green_s: 15,
      max_green_s: 120,
    });
    expect(valid).toEqual({
      clearanceTotal: 24,
      greenPool: 276,
      minRequired: 60,
      maxAllowed: 480,
      isValid: true,
    });

    const impossible = computeGreenPoolPreview({
      cycle_seconds: 60,
      yellow_s: 4,
      all_red_s: 2,
      min_green_s: 15,
      max_green_s: 120,
    });
    expect(impossible.greenPool).toBe(36);
    expect(impossible.isValid).toBe(false);
  });

  it('computes vehicle and PCU totals cleanly', () => {
    expect(sumVehicleCounts(SAMPLE_CYCLE.lanes.east.vehicle_counts)).toBe(40);
    expect(sumCyclePcu(SAMPLE_CYCLE)).toBe(103.5);
  });
});
