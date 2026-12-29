import { describe, expect, it } from 'vitest';
import {
  AUDIT_TABS,
  PIPE_MODES,
  resolveExpandedCycleId,
  toggleAuditTab,
  togglePipeMode,
} from '../lib/historyAuditV2';

describe('toggleAuditTab', () => {
  it('switches cleanly between cycles and overrides tabs', () => {
    expect(toggleAuditTab(AUDIT_TABS.CYCLES)).toBe(AUDIT_TABS.OVERRIDES);
    expect(toggleAuditTab(AUDIT_TABS.OVERRIDES)).toBe(AUDIT_TABS.CYCLES);
  });

  it('defaults unknown or missing values safely to cycles', () => {
    expect(toggleAuditTab(null)).toBe(AUDIT_TABS.CYCLES);
    expect(toggleAuditTab(undefined)).toBe(AUDIT_TABS.CYCLES);
    expect(toggleAuditTab('unknown')).toBe(AUDIT_TABS.CYCLES);
  });
});

describe('resolveExpandedCycleId', () => {
  const sampleCycles = [
    { id: 103, cycle_id: '2026-12-25T15:02:43Z' },
    { id: 102, cycle_id: '2026-12-25T15:02:20Z' },
    { id: 101, cycle_id: '2026-12-25T14:50:14Z' },
  ];

  it('returns null when collapsed regardless of selectedCycleId', () => {
    expect(
      resolveExpandedCycleId({
        cycles: sampleCycles,
        selectedCycleId: 102,
        isExpanded: false,
      })
    ).toBeNull();
  });

  it('returns null when cycles list is empty or invalid', () => {
    expect(
      resolveExpandedCycleId({
        cycles: [],
        selectedCycleId: 102,
        isExpanded: true,
      })
    ).toBeNull();
    expect(
      resolveExpandedCycleId({
        cycles: null,
        selectedCycleId: null,
        isExpanded: true,
      })
    ).toBeNull();
    expect(resolveExpandedCycleId()).toBeNull();
  });

  it('selects the first cycle id when expanded with no prior selection', () => {
    expect(
      resolveExpandedCycleId({
        cycles: sampleCycles,
        selectedCycleId: null,
        isExpanded: true,
      })
    ).toBe(103);
  });

  it('preserves the selected cycle id across live updates when still present', () => {
    const updatedCycles = [
      { id: 104, cycle_id: '2026-12-25T15:07:43Z' },
      ...sampleCycles,
    ];
    expect(
      resolveExpandedCycleId({
        cycles: updatedCycles,
        selectedCycleId: 101,
        isExpanded: true,
      })
    ).toBe(101);
  });

  it('falls back gracefully to the latest cycle id when selectedCycleId ages out', () => {
    const newerCycles = [
      { id: 120, cycle_id: '2026-12-25T16:00:00Z' },
      { id: 119, cycle_id: '2026-12-25T15:55:00Z' },
    ];
    expect(
      resolveExpandedCycleId({
        cycles: newerCycles,
        selectedCycleId: 101,
        isExpanded: true,
      })
    ).toBe(120);
  });

  it('handles falsy numeric id 0 correctly', () => {
    const zeroIdCycles = [
      { id: 0, cycle_id: '2026-12-25T10:00:00Z' },
      { id: 1, cycle_id: '2026-12-25T09:55:00Z' },
    ];
    expect(
      resolveExpandedCycleId({
        cycles: zeroIdCycles,
        selectedCycleId: 0,
        isExpanded: true,
      })
    ).toBe(0);
    expect(
      resolveExpandedCycleId({
        cycles: zeroIdCycles,
        selectedCycleId: null,
        isExpanded: true,
      })
    ).toBe(0);
  });
});

describe('togglePipeMode', () => {
  it('toggles cleanly between live and static modes', () => {
    expect(PIPE_MODES).toEqual(['live', 'static']);
    expect(togglePipeMode('live')).toBe('static');
    expect(togglePipeMode('static')).toBe('live');
  });

  it('defaults unknown or missing values safely to live', () => {
    expect(togglePipeMode(null)).toBe('live');
    expect(togglePipeMode(undefined)).toBe('live');
    expect(togglePipeMode('off')).toBe('live');
  });
});
