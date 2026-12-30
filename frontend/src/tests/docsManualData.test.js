import { describe, expect, it } from 'vitest';
import { LANES } from '../constants/traffic';
import {
  API_ENDPOINT_GROUPS,
  API_ENDPOINTS,
  CORE_ACTION_TRACES,
  DATA_FLOW_STAGES,
  DOCS_CHAPTERS,
  ER_LEGEND_ITEMS,
  ER_RELATIONS,
  ER_TABLES,
  FAILURE_PLAYBOOK,
  FAQ_ITEMS,
  GOLDEN_CYCLE,
  OPERATOR_GUIDE_CARDS,
  OPERATOR_ROLES_MATRIX,
  PCU_VISUAL_WEIGHTS,
  TABLE_DATA_FLOW,
  TIMING_KNOBS_GUIDE,
  WS_EVENTS,
  resolveDocsChapterId,
  verifyGoldenCycleMath,
} from '../lib/docsManualData';

describe('verifyGoldenCycleMath(GOLDEN_CYCLE)', () => {
  it('independently verifies all PCU totals, Green Pool bounds, clamping, priority order, and exact integer sums', () => {
    const result = verifyGoldenCycleMath(GOLDEN_CYCLE);

    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);

    expect(result.pcuScores).toEqual({
      north: 30.5,
      south: 20.5,
      east: 62.0,
      west: 4.0,
    });
    expect(result.totalPcu).toBe(117.0);

    expect(result.clearancePerLane).toBe(6);
    expect(result.clearanceTotal).toBe(24);
    expect(result.greenPool).toBe(276);
    expect(result.minRequired).toBe(60);
    expect(result.maxAllowed).toBe(480);
    expect(result.boundsValid).toBe(true);

    expect(result.clampedCount).toBeGreaterThanOrEqual(1);
    expect(result.clamped).toEqual({
      east: 'max',
      north: null,
      south: null,
      west: 'min',
    });

    expect(result.priorityOrder).toEqual(['east', 'north', 'south', 'west']);

    expect(result.greens).toEqual({
      east: 120,
      north: 84,
      south: 57,
      west: 15,
    });
    expect(result.totalGreenSum).toBe(result.greenPool);
    expect(result.totalPhaseSum).toBe(GOLDEN_CYCLE.timingConfig.cycle_seconds);

    for (const lane of LANES) {
      expect(result.phaseTotals[lane]).toBe(
        result.greens[lane] + result.clearancePerLane
      );
      expect(GOLDEN_CYCLE.cyclePayload.lanes[lane].phase_total_s).toBe(
        result.phaseTotals[lane]
      );
    }
  });

  it('detects tampered cycle numbers instead of rubber-stamping', () => {
    const tampered = {
      ...GOLDEN_CYCLE,
      cyclePayload: {
        ...GOLDEN_CYCLE.cyclePayload,
        lanes: {
          ...GOLDEN_CYCLE.cyclePayload.lanes,
          north: {
            ...GOLDEN_CYCLE.cyclePayload.lanes.north,
            green_s: 85,
          },
        },
      },
    };

    const result = verifyGoldenCycleMath(tampered);
    expect(result.ok).toBe(false);
    expect(result.errors.some((msg) => msg.includes('north green_s'))).toBe(true);
  });
});

describe('Chapter registry, hash resolver, and Chapter 1 Operator Manual data', () => {
  it('defines 6 modular chapters (CH-01..CH-06) with no Deployment chapter yet', () => {
    expect(DOCS_CHAPTERS).toHaveLength(6);
    expect(DOCS_CHAPTERS.map((ch) => ch.id)).toEqual([
      'manual',
      'data-flow',
      'database',
      'math',
      'faq',
      'api',
    ]);
    expect(new Set(DOCS_CHAPTERS.map((ch) => ch.id)).size).toBe(6);
    expect(
      DOCS_CHAPTERS.some((ch) => /deploy|docker|nginx/i.test(`${ch.id} ${ch.title}`))
    ).toBe(false);
  });

  it('resolves chapter hashes cleanly and defaults safely to manual', () => {
    expect(resolveDocsChapterId('#manual')).toBe('manual');
    expect(resolveDocsChapterId('#data-flow')).toBe('data-flow');
    expect(resolveDocsChapterId('#database')).toBe('database');
    expect(resolveDocsChapterId('math')).toBe('math');
    expect(resolveDocsChapterId('#FAQ')).toBe('faq');
    expect(resolveDocsChapterId('##api')).toBe('api');
    expect(resolveDocsChapterId('')).toBe('manual');
    expect(resolveDocsChapterId('#unknown')).toBe('manual');
    expect(resolveDocsChapterId(null)).toBe('manual');
  });

  it('includes a 3-row Roles Matrix, 5-knob Timing Guide (with 84s & 300s examples), and 6 bulleted operational steps', () => {
    expect(OPERATOR_ROLES_MATRIX.map((r) => r.role)).toEqual([
      'Visitor',
      'Officer',
      'Admin',
    ]);

    expect(TIMING_KNOBS_GUIDE).toHaveLength(5);
    expect(TIMING_KNOBS_GUIDE.map((k) => k.id)).toEqual([
      'cycle',
      'yellow',
      'all-red',
      'green-pool',
      'min-max-green',
    ]);
    const greenPoolKnob = TIMING_KNOBS_GUIDE.find((k) => k.id === 'green-pool');
    expect(greenPoolKnob?.examples).toHaveLength(2);
    expect(greenPoolKnob?.examples[0].cycle).toContain('84s');
    expect(greenPoolKnob?.examples[0].pool).toContain('60s');
    expect(greenPoolKnob?.examples[1].cycle).toContain('300s');
    expect(greenPoolKnob?.examples[1].pool).toContain('276s');

    expect(OPERATOR_GUIDE_CARDS).toHaveLength(6);
    for (const card of OPERATOR_GUIDE_CARDS) {
      expect(card.bullets).toHaveLength(2);
      for (const bullet of card.bullets) {
        expect(bullet.lead.length).toBeGreaterThan(3);
        expect(bullet.text.length).toBeGreaterThan(15);
      }
    }
  });
});

describe('Chapter 2 action traces and structured FROM -> DATA PASSED -> TO handoffs', () => {
  it('defines the 3 core end-to-end action traces and 6 flow stages', () => {
    expect(CORE_ACTION_TRACES.map((t) => t.id)).toEqual([
      'run-cycle',
      'emergency-override',
      'admin-calibration',
    ]);
    for (const trace of CORE_ACTION_TRACES) {
      expect(trace.nodes.length).toBeGreaterThanOrEqual(6);
    }

    expect(DATA_FLOW_STAGES).toHaveLength(6);
  });

  it('provides explicit FROM -> DATA PASSED -> TO handoffs, file/page pills, highlights, and valid JSON on all 6 steps', () => {
    expect(GOLDEN_CYCLE.handoffSteps).toHaveLength(6);
    for (const step of GOLDEN_CYCLE.handoffSteps) {
      expect(step.processSummary.length).toBeGreaterThan(20);
      expect(step.handoff.from.length).toBeGreaterThan(5);
      expect(step.handoff.dataPassed.length).toBeGreaterThan(10);
      expect(step.handoff.to.length).toBeGreaterThan(5);
      expect(step.backendFiles.length).toBeGreaterThanOrEqual(2);
      expect(step.frontendPages.length).toBeGreaterThanOrEqual(2);
      expect(step.highlights.length).toBeGreaterThanOrEqual(3);
      expect(() => JSON.parse(step.outputJson)).not.toThrow();
    }
  });
});

describe('Chapter 3 ER schema, Chapter 4 visual math, Chapter 5 failure cards, and Chapter 6 API/WS contracts', () => {
  it('documents all 4 PostgreSQL tables, ER legend items, and Page/API -> Table -> Page data movement', () => {
    const expectedTables = ['cycle_logs', 'junction_configs', 'override_logs', 'users'];
    expect(ER_TABLES.map((t) => t.name).sort()).toEqual(expectedTables);
    expect(TABLE_DATA_FLOW.map((row) => row.table).sort()).toEqual(expectedTables);
    expect(ER_LEGEND_ITEMS).toHaveLength(3);

    for (const row of TABLE_DATA_FLOW) {
      expect(row.whoWrites.length).toBeGreaterThan(15);
      expect(row.whatStored.length).toBeGreaterThan(15);
      expect(row.whoReads.length).toBeGreaterThan(15);
    }

    const tableNames = new Set(ER_TABLES.map((t) => t.name));
    expect(ER_RELATIONS.length).toBeGreaterThanOrEqual(3);
    for (const rel of ER_RELATIONS) {
      expect(tableNames.has(rel.fromTable)).toBe(true);
      expect(tableNames.has(rel.toTable)).toBe(true);
    }
  });

  it('orders PCU visual weights cleanly from Bicycle (0.2) to Truck (3.5)', () => {
    expect(PCU_VISUAL_WEIGHTS.map((item) => [item.key, item.weight])).toEqual([
      ['bicycle', 0.2],
      ['motorcycle', 0.5],
      ['car', 1.0],
      ['bus', 3.0],
      ['truck', 3.5],
    ]);
  });

  it('provides 5 scannable failure scenario cards and 9 concise FAQ items', () => {
    expect(FAILURE_PLAYBOOK).toHaveLength(5);
    expect(FAILURE_PLAYBOOK.map((item) => item.badge)).toEqual([
      'FALLBACK',
      'GUARD',
      'OVERRIDE',
      'AUTO-RECONNECT',
      'VALIDATION',
    ]);
    for (const row of FAILURE_PLAYBOOK) {
      expect(row.headline.length).toBeGreaterThan(10);
      expect(row.summary.length).toBeGreaterThan(20);
      expect(row.technicalTrigger.length).toBeGreaterThan(10);
    }

    expect(FAQ_ITEMS).toHaveLength(9);
    expect(new Set(FAQ_ITEMS.map((item) => item.id)).size).toBe(FAQ_ITEMS.length);
  });

  it('groups all 18 real REST routes cleanly without omissions or duplicates and lists all 4 WS events', () => {
    expect(API_ENDPOINTS).toHaveLength(18);
    expect(API_ENDPOINT_GROUPS).toHaveLength(4);

    const groupedEndpoints = API_ENDPOINT_GROUPS.flatMap((g) => g.endpoints);
    expect(groupedEndpoints).toHaveLength(API_ENDPOINTS.length);

    const uniqueKeys = new Set(
      groupedEndpoints.map((ep) => `${ep.method} ${ep.path}`)
    );
    expect(uniqueKeys.size).toBe(18);

    const clipPaths = API_ENDPOINTS.filter((ep) =>
      ep.path.startsWith('/api/config/clips')
    );
    expect(clipPaths.map((ep) => `${ep.method} ${ep.path}`)).toEqual([
      'GET /api/config/clips',
      'POST /api/config/clips/{lane}',
      'DELETE /api/config/clips/{lane}',
      'DELETE /api/config/clips',
    ]);

    expect(WS_EVENTS.map((ev) => ev.type)).toEqual([
      'initial_state',
      'cycle_updated',
      'override_updated',
      'config_updated',
    ]);
  });
});
