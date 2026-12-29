import { useState } from 'react';
import { ChevronDown, ChevronUp, ClipboardList, History } from 'lucide-react';
import { LANE_LABELS, LANE_SHORT, LANES } from '../../constants/traffic';
import {
  AUDIT_TABS,
  PIPE_MODES,
  resolveExpandedCycleId,
  toggleAuditTab,
  togglePipeMode,
} from '../../lib/historyAuditV2';
import { formatTimestamp, sumCyclePcu, sumVehicleCounts } from '../../lib/signalTimeline';
import { useTrafficStore } from '../../store/useTrafficStore';

const PIPE_MODE_LABELS = Object.freeze({
  live: 'Live',
  static: 'Static',
});

function RotarySwitch({
  label,
  ariaLabel,
  pressed,
  disabled = false,
  angleDeg,
  indicatorClass,
  ringClass,
  labelClass,
  onClick,
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={pressed}
      aria-label={ariaLabel}
      onClick={onClick}
      className={`group flex flex-col items-center gap-1.5 rounded-lg px-1 py-0.5 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
        disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
      }`}
    >
      <span
        aria-hidden="true"
        className={`hw-rotary-knob relative flex h-9 w-9 items-center justify-center rounded-full border transition ${ringClass}`}
      >
        <span
          className="block h-full w-full transition-transform duration-200"
          style={{ transform: `rotate(${angleDeg}deg)` }}
        >
          <span
            className={`mx-auto mt-1.5 block h-3 w-1 rounded-full transition ${indicatorClass}`}
          />
        </span>
      </span>
      <span
        className={`font-mono text-[10px] font-semibold uppercase tracking-wider transition ${labelClass}`}
      >
        {label}
      </span>
    </button>
  );
}

export default function HistoryAuditTabsV2() {
  const cycleHistory = useTrafficStore((s) => s.cycleHistory);
  const overrideHistory = useTrafficStore((s) => s.overrideHistory);
  const wsStatus = useTrafficStore((s) => s.wsStatus);

  const [activeTab, setActiveTab] = useState(AUDIT_TABS.CYCLES);
  const [selectedCycleId, setSelectedCycleId] = useState(null);
  const [isDetailExpanded, setIsDetailExpanded] = useState(false);
  const [pipeMode, setPipeMode] = useState('live');

  const expandedCycleId =
    activeTab === AUDIT_TABS.CYCLES
      ? resolveExpandedCycleId({
          cycles: cycleHistory,
          selectedCycleId,
          isExpanded: isDetailExpanded,
        })
      : null;

  const expandedCycle =
    expandedCycleId != null
      ? cycleHistory.find((item) => item.id === expandedCycleId) ?? null
      : null;

  const isCyclesTab = activeTab === AUDIT_TABS.CYCLES;
  const isDetailActive = Boolean(expandedCycle);
  const canToggleDetail = isCyclesTab && cycleHistory.length > 0;

  const handleToggleRow = (id) => {
    if (expandedCycleId === id) {
      setIsDetailExpanded(false);
      setSelectedCycleId(null);
    } else {
      setSelectedCycleId(id);
      setIsDetailExpanded(true);
    }
  };

  const handleDetailSwitch = () => {
    if (!canToggleDetail) return;
    setIsDetailExpanded((expanded) => !expanded);
  };

  return (
    <section aria-label="History and Audit Logs" className="relative pb-3 pt-5">
      {/* Top-right angled stub antenna protruding cleanly from upper-right chassis rim */}
      <div
        aria-hidden="true"
        className="hw-antenna-stub pointer-events-none absolute right-6 top-0.5 z-0 h-8 w-2 origin-bottom rotate-[20deg] rounded-t-full border border-b-0 border-line/35 sm:right-8"
      />

      {/* Left-flank decorative 3-piece hardware knob assembly (hidden below sm to prevent overflow) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-full top-[62px] z-0 -mr-[1px] hidden flex-col items-end gap-3 sm:flex"
      >
        <span className="hw-flank-tab block h-5 w-[9px] rounded-l-md border border-r-0 border-line/25" />
        <span className="hw-thumbwheel-left block h-14 w-[14px] rounded-l-md border border-r-0 border-line/30" />
        <span className="hw-flank-tab block h-5 w-[9px] rounded-l-md border border-r-0 border-line/25" />
      </div>

      {/* Single unified hardware recorder chassis */}
      <div className="hw-chassis-surface relative z-[1] rounded-2xl border border-line/20 p-4 sm:p-5">
        {/* Top chassis control bar */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
          {/* Twin tactile rotary switches */}
          <div className="flex flex-wrap items-center gap-3.5">
            <RotarySwitch
              label={isCyclesTab ? 'CYCLES' : 'AUDIT'}
              ariaLabel={`Active log deck: ${
                isCyclesTab ? 'Cycle History' : 'Override Audit Log'
              }. Activate to switch between Cycles and Audit.`}
              pressed={!isCyclesTab}
              angleDeg={isCyclesTab ? -28 : 28}
              ringClass={
                isCyclesTab
                  ? 'border-accent/45 shadow-[0_0_12px_rgb(var(--hw-trace-mint)/0.22)] group-hover:border-accent/70'
                  : 'border-signal-amber/50 shadow-[0_0_12px_rgb(var(--hw-trace-amber)/0.24)] group-hover:border-signal-amber/75'
              }
              indicatorClass={
                isCyclesTab
                  ? 'bg-hw-trace-mint shadow-[0_0_8px_rgb(var(--hw-trace-mint)/0.85)]'
                  : 'bg-hw-trace-amber shadow-[0_0_8px_rgb(var(--hw-trace-amber)/0.85)]'
              }
              labelClass={isCyclesTab ? 'text-accent' : 'text-signal-amber-text'}
              onClick={() => setActiveTab((tab) => toggleAuditTab(tab))}
            />

            <RotarySwitch
              label={isDetailActive ? 'DETAIL' : 'COMPACT'}
              ariaLabel={
                canToggleDetail
                  ? `Cycle breakdown view: ${
                      isDetailActive ? 'Detail expanded' : 'Compact collapsed'
                    }. Activate to toggle cycle breakdown drawer.`
                  : 'Cycle breakdown toggle unavailable on Audit tab or when no cycles are recorded.'
              }
              pressed={isDetailActive}
              disabled={!canToggleDetail}
              angleDeg={isDetailActive ? -28 : 28}
              ringClass={
                isDetailActive
                  ? 'border-info/55 shadow-[0_0_12px_rgb(var(--hw-trace-cyan)/0.28)] group-hover:border-info/80'
                  : 'border-line/25 group-hover:border-line/45'
              }
              indicatorClass={
                isDetailActive
                  ? 'bg-hw-trace-cyan shadow-[0_0_8px_rgb(var(--hw-trace-cyan)/0.9)]'
                  : 'bg-secondary/75'
              }
              labelClass={isDetailActive ? 'text-info' : 'text-muted'}
              onClick={handleDetailSwitch}
            />
          </div>

          {/* Hardware module stencil + local conduit pipe motion toggle */}
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-[11px] text-muted">Pipe:</span>
              <div
                role="group"
                aria-label="Conduit pipe animation mode"
                className="inline-flex items-center rounded-lg border border-line/20 bg-hw-oled/90 p-0.5"
              >
                {PIPE_MODES.map((mode) => {
                  const active = pipeMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        if (!active) {
                          setPipeMode((current) => togglePipeMode(current));
                        }
                      }}
                      className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${
                        active
                          ? 'bg-hw-keycap text-primary shadow-sm'
                          : 'text-muted hover:text-secondary'
                      }`}
                    >
                      {PIPE_MODE_LABELS[mode]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="text-left sm:text-right">
              <div className="font-mono text-[13px] font-bold tracking-wider text-primary">
                LOG-MK4
              </div>
              <div className="font-mono text-[10px] uppercase tracking-widest text-muted">
                CYCLE &amp; AUDIT DECK
              </div>
            </div>
          </div>
        </div>

        {/* Recessed OLED Screen */}
        <div className="hw-oled-bay overflow-hidden rounded-xl border border-line/15 bg-hw-oled">
          {/* Synchronized tab strip + right-aligned hint */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/15 bg-hw-keycap/35 px-3.5 py-2.5 sm:px-4">
            <div
              role="tablist"
              aria-label="Operational history tabs"
              className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-line/15 bg-hw-oled p-1"
            >
              <button
                type="button"
                role="tab"
                id="tab-cycles-v2"
                aria-selected={isCyclesTab}
                aria-controls="panel-cycles-v2"
                onClick={() => setActiveTab(AUDIT_TABS.CYCLES)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${
                  isCyclesTab
                    ? 'border border-line/20 bg-hw-keycap text-primary shadow-sm'
                    : 'border border-transparent text-muted hover:text-secondary'
                }`}
              >
                <History className="h-3.5 w-3.5" aria-hidden="true" />
                Cycle History
                <span
                  className={`ml-0.5 rounded border px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                    isCyclesTab
                      ? 'border-accent/45 bg-accent/10 text-accent'
                      : 'border-line/15 bg-hw-oled text-secondary'
                  }`}
                >
                  {cycleHistory.length}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                id="tab-overrides-v2"
                aria-selected={!isCyclesTab}
                aria-controls="panel-overrides-v2"
                onClick={() => setActiveTab(AUDIT_TABS.OVERRIDES)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${
                  !isCyclesTab
                    ? 'border border-line/20 bg-hw-keycap text-primary shadow-sm'
                    : 'border border-transparent text-muted hover:text-secondary'
                }`}
              >
                <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
                Override Audit Log
                <span
                  className={`ml-0.5 rounded border px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                    !isCyclesTab
                      ? 'border-signal-amber/45 bg-signal-amber/15 text-signal-amber-text'
                      : 'border-line/15 bg-hw-oled text-secondary'
                  }`}
                >
                  {overrideHistory.length}
                </span>
              </button>
            </div>

            <span className="font-mono text-[11px] text-muted">
              {isCyclesTab
                ? 'Select any row to inspect lane telemetry'
                : 'Chronological manual override audit trail'}
            </span>
          </div>

          {/* Cycle History Panel */}
          {isCyclesTab && (
            <div
              id="panel-cycles-v2"
              role="tabpanel"
              aria-labelledby="tab-cycles-v2"
              className="p-3 sm:p-4"
            >
              <div className="ops-scroll overflow-x-auto rounded-lg border border-line/10 bg-hw-oled">
                <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-line/15 bg-hw-keycap/40 font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
                      <th className="px-4 py-2.5">Cycle ID</th>
                      <th className="px-4 py-2.5">Recorded</th>
                      <th className="px-4 py-2.5">Priority Order</th>
                      <th className="px-4 py-2.5 text-right">Total PCU</th>
                      <th className="px-4 py-2.5">Mode</th>
                      <th className="px-4 py-2.5 text-right">Inspect</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/10">
                    {cycleHistory.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-10 text-center">
                          <div className="hw-no-signal-grid mx-auto max-w-md rounded-lg border border-line/15 bg-hw-keycap/30 px-4 py-5">
                            <span className="inline-block rounded border border-line/20 bg-hw-keycap px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-secondary">
                              NO CYCLE RECORDS
                            </span>
                            <p className="mt-2 text-xs text-muted">
                              No signal cycles recorded yet. Trigger an ML cycle to populate
                              history.
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      cycleHistory.map((item) => {
                        const isSelected = item.id === expandedCycleId;
                        const totalPcu = sumCyclePcu(item.payload);
                        return (
                          <tr
                            key={item.id}
                            onClick={() => handleToggleRow(item.id)}
                            className={`cursor-pointer transition ${
                              isSelected
                                ? 'bg-accent/10'
                                : 'hover:bg-hw-keycap/45'
                            }`}
                          >
                            <td className="px-4 py-3 font-mono text-xs text-primary">
                              {item.cycle_id}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs tabular-nums text-secondary">
                              {formatTimestamp(item.created_at)}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap gap-1">
                                {item.payload?.priority_order?.map((lane) => (
                                  <span
                                    key={lane}
                                    className="rounded border border-line/15 bg-hw-keycap/85 px-1.5 py-0.5 font-mono text-[10px] text-secondary"
                                  >
                                    {LANE_SHORT[lane]}:{item.payload.lanes?.[lane]?.green_s ?? 0}s
                                  </span>
                                ))}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums text-primary">
                              {totalPcu.toFixed(1)}
                            </td>
                            <td className="px-4 py-3">
                              {item.fallback_mode ? (
                                <span className="rounded-full border border-signal-amber/40 bg-signal-amber/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-signal-amber-text">
                                  Fallback
                                </span>
                              ) : (
                                <span className="rounded-full border border-signal-green/40 bg-signal-green/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-signal-green-text">
                                  Adaptive
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  handleToggleRow(item.id);
                                }}
                                aria-expanded={isSelected}
                                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-mono text-[11px] font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${
                                  isSelected
                                    ? 'border-info/45 bg-hw-keycap text-primary'
                                    : 'border-line/20 bg-hw-keycap/85 text-secondary hover:border-accent/45 hover:text-primary'
                                }`}
                              >
                                {isSelected ? (
                                  <>
                                    Hide <ChevronUp className="h-3 w-3" aria-hidden="true" />
                                  </>
                                ) : (
                                  <>
                                    Details <ChevronDown className="h-3 w-3" aria-hidden="true" />
                                  </>
                                )}
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Inline Cycle Breakdown Drawer */}
              {expandedCycle && (
                <div className="mt-3.5 rounded-xl border border-line/20 bg-hw-chassis/35 p-3.5 sm:p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-primary">
                      Cycle Breakdown —{' '}
                      <span className="font-mono text-accent">{expandedCycle.cycle_id}</span>
                    </h3>
                    <span className="font-mono text-[11px] tabular-nums text-muted">
                      Cycle: {expandedCycle.cycle_seconds}s · Yellow:{' '}
                      {expandedCycle.payload?.yellow_s}s · All-Red:{' '}
                      {expandedCycle.payload?.all_red_s}s
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                    {LANES.map((lane) => {
                      const data = expandedCycle.payload?.lanes?.[lane];
                      const cam = expandedCycle.payload?.data_quality?.camera_status?.[lane];
                      return (
                        <div
                          key={lane}
                          className="rounded-lg border border-line/15 bg-hw-oled/90 p-3 text-xs"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-primary">
                              {LANE_LABELS[lane]}
                            </span>
                            <span
                              className={`font-mono text-[10px] font-semibold uppercase ${
                                cam === 'error'
                                  ? 'text-signal-red-text'
                                  : 'text-signal-green-text'
                              }`}
                            >
                              {cam ?? '—'}
                            </span>
                          </div>
                          <div className="mt-2 space-y-1 font-mono text-[11px] tabular-nums text-secondary">
                            <div>
                              PCU:{' '}
                              <span className="text-primary">
                                {data?.pcu_score != null ? data.pcu_score.toFixed(1) : '—'}
                              </span>
                            </div>
                            <div>
                              Green:{' '}
                              <span className="text-signal-green-text">
                                {data?.green_s ?? '—'}s
                              </span>{' '}
                              (Total {data?.phase_total_s ?? '—'}s)
                            </div>
                            <div>
                              Vehicles:{' '}
                              <span className="text-info">
                                {sumVehicleCounts(data?.vehicle_counts)}
                              </span>
                              {data?.clamped ? ` · clamp:${data.clamped}` : ''}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Override Audit Panel */}
          {!isCyclesTab && (
            <div
              id="panel-overrides-v2"
              role="tabpanel"
              aria-labelledby="tab-overrides-v2"
              className="p-3 sm:p-4"
            >
              <div className="ops-scroll overflow-x-auto rounded-lg border border-line/10 bg-hw-oled">
                <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-line/15 bg-hw-keycap/40 font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
                      <th className="px-4 py-2.5">Lane</th>
                      <th className="px-4 py-2.5">Operator</th>
                      <th className="px-4 py-2.5">Reason</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5">Started</th>
                      <th className="px-4 py-2.5">Ended</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/10">
                    {overrideHistory.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-10 text-center">
                          <div className="hw-no-signal-grid mx-auto max-w-md rounded-lg border border-line/15 bg-hw-keycap/30 px-4 py-5">
                            <span className="inline-block rounded border border-line/20 bg-hw-keycap px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-secondary">
                              NO OVERRIDE RECORDS
                            </span>
                            <p className="mt-2 text-xs text-muted">
                              No manual overrides have been logged yet.
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      overrideHistory.map((item) => (
                        <tr key={item.id} className="transition hover:bg-hw-keycap/45">
                          <td className="px-4 py-3 font-mono text-xs font-semibold uppercase text-primary">
                            {item.lane}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-secondary">
                            {item.username || `#${item.user_id}`}
                          </td>
                          <td
                            className="max-w-xs truncate px-4 py-3 text-xs text-primary"
                            title={item.reason}
                          >
                            {item.reason}
                          </td>
                          <td className="px-4 py-3">
                            {item.active ? (
                              <span className="rounded-full border border-signal-red/45 bg-signal-red/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-signal-red-text">
                                ACTIVE
                              </span>
                            ) : (
                              <span className="rounded-full border border-line/20 bg-hw-keycap px-2.5 py-0.5 font-mono text-[10px] text-muted">
                                Ended
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs tabular-nums text-secondary">
                            {formatTimestamp(item.started_at)}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs tabular-nums text-muted">
                            {formatTimestamp(item.ended_at)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Chassis footer micro-strip */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-muted">
          <div aria-hidden="true" className="flex items-center gap-2">
            <span className="h-2 w-4 rounded-[2px] border border-line/25 bg-hw-oled shadow-inner" />
            <span className="h-2 w-4 rounded-[2px] border border-line/25 bg-hw-oled shadow-inner" />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 tracking-wider">
            <span className="text-secondary">
              REC {cycleHistory.length} CYC · {overrideHistory.length} AUD
            </span>
            <span className="text-muted">·</span>
            <span className="uppercase">SYNC {wsStatus}</span>
            <span className="text-muted">·</span>
            <span className="font-semibold text-secondary">IO-PORT // 2X</span>
          </div>
        </div>
      </div>

      {/* Double-walled under-chassis U-shaped conduit pipe (pure-CSS concentric borders) */}
      <div
        aria-hidden="true"
        className="pointer-events-none relative mx-auto -mt-[1px] h-[36px] w-[72%] min-w-[240px] max-w-[820px]"
      >
        {/* Outer metallic conduit wall: 20px outer radius - 2px border - 10px inset = 8px inner cutout radius */}
        <div className="hw-conduit-pipe relative h-full w-full rounded-b-[20px] border-2 border-t-0 border-line/35">
          {/* Concentric inner hollow cutout revealing dashboard background */}
          <div className="absolute inset-x-[10px] bottom-[10px] top-0 rounded-b-[8px] border-2 border-t-0 border-line/25 bg-base" />

          {/* Horizontal bottom pipe channel carrying the glowing packet under the z-[2] collars */}
          <div className="hw-conduit-track absolute bottom-[1px] left-[18px] right-[18px] z-[1] h-[8px] overflow-hidden rounded-full">
            {pipeMode === 'live' && (
              <span className="hw-conduit-packet block h-full w-[clamp(56px,22cqi,148px)] rounded-full" />
            )}
          </div>

          {/* Left span: paired Mint + Amber collar bands */}
          <div className="absolute bottom-0 left-[22%] z-[2] flex h-[10px] items-stretch gap-[3px]">
            <span className="w-[4px] bg-hw-trace-mint shadow-[0_0_6px_rgb(var(--hw-trace-mint)/0.65)]" />
            <span className="w-[4px] bg-hw-trace-amber shadow-[0_0_6px_rgb(var(--hw-trace-amber)/0.65)]" />
          </div>

          {/* Right span: Cyan collar band */}
          <span className="absolute bottom-0 right-[24%] z-[2] h-[10px] w-[4px] bg-hw-trace-cyan shadow-[0_0_6px_rgb(var(--hw-trace-cyan)/0.65)]" />
        </div>
      </div>
    </section>
  );
}
