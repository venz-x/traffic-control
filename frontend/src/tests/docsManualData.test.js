import { describe, expect, it } from 'vitest';
import { LANES } from '../constants/traffic';
import {
  API_ENDPOINTS,
  DOCS_CHAPTERS,
  ER_RELATIONS,
  ER_TABLES,
  FAILURE_PLAYBOOK,
  FAQ_ITEMS,
  GOLDEN_CYCLE,
  OPERATOR_GUIDE_CARDS,
  OPERATOR_ROLES_MATRIX,
  WS_EVENTS,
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

    // Demonstrates at least one clamped lane (both max and min)
    expect(result.clampedCount).toBeGreaterThanOrEqual(1);
    expect(result.clamped).toEqual({
      east: 'max',
      north: null,
      south: null,
      west: 'min',
    });

    // Descending priority order
    expect(result.priorityOrder).toEqual(['east', 'north', 'south', 'west']);

    // Exact integer sums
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

describe('Documentation chapters and operator manual data', () => {
  it('defines exactly 6 modular chapters (CH-01..CH-06) with no Deployment chapter yet', () => {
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

  it('includes a 3-row Roles Matrix and 6 numbered Operator Guide cards', () => {
    expect(OPERATOR_ROLES_MATRIX.map((r) => r.role)).toEqual([
      'Visitor',
      'Officer',
      'Admin',
    ]);
    expect(OPERATOR_GUIDE_CARDS).toHaveLength(6);
    expect(OPERATOR_GUIDE_CARDS.map((c) => c.step)).toEqual([
      '01',
      '02',
      '03',
      '04',
      '05',
      '06',
    ]);
  });

  it('traces the Golden Cycle across all 6 handoff cards with valid JSON output blocks', () => {
    expect(GOLDEN_CYCLE.handoffSteps).toHaveLength(6);
    for (const step of GOLDEN_CYCLE.handoffSteps) {
      expect(step.inputSummary.length).toBeGreaterThan(10);
      expect(step.whatHappens.length).toBeGreaterThan(10);
      expect(() => JSON.parse(step.outputJson)).not.toThrow();
    }
  });
});

describe('ER schema, failure playbook, FAQ, and API/WS contracts', () => {
  it('documents all 4 real PostgreSQL tables and their relationships', () => {
    expect(ER_TABLES.map((t) => t.name).sort()).toEqual([
      'cycle_logs',
      'junction_configs',
      'override_logs',
      'users',
    ]);
    for (const table of ER_TABLES) {
      expect(table.columns.length).toBeGreaterThanOrEqual(5);
      expect(table.purpose.length).toBeGreaterThan(20);
    }

    const tableNames = new Set(ER_TABLES.map((t) => t.name));
    expect(ER_RELATIONS.length).toBeGreaterThanOrEqual(3);
    for (const rel of ER_RELATIONS) {
      expect(tableNames.has(rel.fromTable)).toBe(true);
      expect(tableNames.has(rel.toTable)).toBe(true);
    }
    expect(
      ER_RELATIONS.some(
        (rel) =>
          rel.kind === 'fk' &&
          rel.fromTable === 'users' &&
          rel.toTable === 'override_logs' &&
          rel.toColumn === 'user_id'
      )
    ).toBe(true);
  });

  it('provides complete Failure Playbook scenarios and 8-10 plain-language FAQ items', () => {
    expect(FAILURE_PLAYBOOK).toHaveLength(5);
    for (const row of FAILURE_PLAYBOOK) {
      expect(row.scenario.length).toBeGreaterThan(8);
      expect(row.detection.length).toBeGreaterThan(8);
      expect(row.behavior.length).toBeGreaterThan(20);
    }

    expect(FAQ_ITEMS.length).toBeGreaterThanOrEqual(8);
    expect(FAQ_ITEMS.length).toBeLessThanOrEqual(10);
    expect(new Set(FAQ_ITEMS.map((item) => item.id)).size).toBe(FAQ_ITEMS.length);
  });

  it('documents all real REST endpoints (including /api/config/clips) and 4 WS events', () => {
    expect(API_ENDPOINTS.length).toBe(18);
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
