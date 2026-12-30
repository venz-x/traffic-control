import { describe, expect, it } from 'vitest';
import { VEHICLE_LABELS } from '../constants/traffic';
import {
  DEFAULT_LED_SEGMENTS,
  computePcuComparator,
} from '../lib/adminConfigV2';
import {
  DEMO_PCU_WEIGHTS,
  FLOW_MODES,
  PIPELINE_CONNECTORS,
  PIPELINE_STAGES,
  toggleFlowMode,
} from '../lib/landingPipeline';

describe('PIPELINE_STAGES descriptors', () => {
  it('defines 4 stages alternating left -> right -> left -> right with unique flank shapes', () => {
    expect(PIPELINE_STAGES).toHaveLength(4);
    expect(PIPELINE_STAGES.map((stage) => stage.id)).toEqual([
      'cam',
      'pcu',
      'sig',
      'ops',
    ]);
    expect(PIPELINE_STAGES.map((stage) => stage.align)).toEqual([
      'left',
      'right',
      'left',
      'right',
    ]);

    const flankShapes = PIPELINE_STAGES.map((stage) => stage.flankShape);
    expect(new Set(flankShapes).size).toBe(4);
    expect(flankShapes).toEqual([
      'optical-rail',
      'antenna-latch',
      'thumbwheel-chamfer',
      'heatsink-bracket',
    ]);
  });

  it('exposes the required #pipeline and #safety anchor IDs on stages 1 and 3', () => {
    expect(PIPELINE_STAGES[0].anchorId).toBe('pipeline');
    expect(PIPELINE_STAGES[1].anchorId).toBeNull();
    expect(PIPELINE_STAGES[2].anchorId).toBe('safety');
    expect(PIPELINE_STAGES[3].anchorId).toBeNull();
  });
});

describe('PIPELINE_CONNECTORS fluid pipe chain', () => {
  it('chains continuously from Hero (center-to-left) through alternating stages to Terminal Rack (right-to-center)', () => {
    expect(PIPELINE_CONNECTORS).toHaveLength(5);
    expect(PIPELINE_CONNECTORS.map((item) => item.variant)).toEqual([
      'center-to-left',
      'left-to-right',
      'right-to-left',
      'left-to-right',
      'right-to-center',
    ]);

    expect(PIPELINE_CONNECTORS[0]).toMatchObject({
      fromPort: 'OUT-01',
      toPort: PIPELINE_STAGES[0].inPort,
    });

    for (let idx = 0; idx < PIPELINE_STAGES.length - 1; idx += 1) {
      expect(PIPELINE_CONNECTORS[idx + 1]).toMatchObject({
        fromPort: PIPELINE_STAGES[idx].outPort,
        toPort: PIPELINE_STAGES[idx + 1].inPort,
      });
    }

    expect(PIPELINE_CONNECTORS[4]).toMatchObject({
      fromPort: PIPELINE_STAGES[3].outPort,
      toPort: 'IN-BUS',
    });
  });
});

describe('FLOW_MODES and toggleFlowMode', () => {
  it('toggles between live and static and falls back safely to live on invalid input', () => {
    expect(FLOW_MODES).toEqual(['live', 'static']);
    expect(Object.isFrozen(FLOW_MODES)).toBe(true);

    expect(toggleFlowMode('live')).toBe('static');
    expect(toggleFlowMode('static')).toBe('live');
    expect(toggleFlowMode('')).toBe('live');
    expect(toggleFlowMode(null)).toBe('live');
    expect(toggleFlowMode(undefined)).toBe('live');
    expect(toggleFlowMode('paused')).toBe('live');
  });
});

describe('DEMO_PCU_WEIGHTS integration with computePcuComparator', () => {
  it('matches canonical SPEC weights and produces valid LED segments and tiers across all 5 classes', () => {
    expect(DEMO_PCU_WEIGHTS).toEqual({
      bicycle: 0.2,
      car: 1.0,
      motorcycle: 0.5,
      bus: 3.0,
      truck: 3.5,
    });

    const comparator = computePcuComparator(DEMO_PCU_WEIGHTS, DEFAULT_LED_SEGMENTS);
    expect(Object.keys(comparator).sort()).toEqual([...VEHICLE_LABELS].sort());

    for (const label of VEHICLE_LABELS) {
      const entry = comparator[label];
      expect(entry.value).toBe(DEMO_PCU_WEIGHTS[label]);
      expect(entry.litSegments).toBeGreaterThanOrEqual(1);
      expect(entry.litSegments).toBeLessThanOrEqual(DEFAULT_LED_SEGMENTS);
      expect(['low', 'mid', 'high']).toContain(entry.tier);
    }

    expect(comparator.bicycle.tier).toBe('low');
    expect(comparator.motorcycle.tier).toBe('low');
    expect(comparator.car.tier).toBe('mid');
    expect(comparator.bus.tier).toBe('high');
    expect(comparator.truck.tier).toBe('high');
    expect(comparator.truck.litSegments).toBe(DEFAULT_LED_SEGMENTS);
  });
});
