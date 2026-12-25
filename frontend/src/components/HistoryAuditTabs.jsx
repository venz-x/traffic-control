import { useState } from 'react';
import { ChevronDown, ChevronUp, ClipboardList, History } from 'lucide-react';
import { LANE_LABELS, LANE_SHORT, LANES } from '../constants/traffic';
import { formatTimestamp, sumCyclePcu, sumVehicleCounts } from '../lib/signalTimeline';
import { useTrafficStore } from '../store/useTrafficStore';

export default function HistoryAuditTabs() {
  const cycleHistory = useTrafficStore((s) => s.cycleHistory);
  const overrideHistory = useTrafficStore((s) => s.overrideHistory);

  const [activeTab, setActiveTab] = useState('cycles');
  const [selectedCycleId, setSelectedCycleId] = useState(null);

  const selectedCycle = cycleHistory.find((item) => item.id === selectedCycleId) || null;

  return (
    <section
      aria-label="History and Audit Logs"
      className="rounded-2xl border border-line/15 bg-card p-5"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Operational history tabs"
          className="inline-flex rounded-xl border border-line/15 bg-inset p-1"
        >
          <button
            type="button"
            role="tab"
            id="tab-cycles"
            aria-selected={activeTab === 'cycles'}
            aria-controls="panel-cycles"
            onClick={() => setActiveTab('cycles')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === 'cycles'
                ? 'bg-card text-primary shadow-sm'
                : 'text-muted hover:text-secondary'
            }`}
          >
            <History className="h-3.5 w-3.5" aria-hidden="true" />
            Cycle History
            <span className="ml-0.5 rounded bg-recessed px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-secondary">
              {cycleHistory.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            id="tab-overrides"
            aria-selected={activeTab === 'overrides'}
            aria-controls="panel-overrides"
            onClick={() => setActiveTab('overrides')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === 'overrides'
                ? 'bg-card text-primary shadow-sm'
                : 'text-muted hover:text-secondary'
            }`}
          >
            <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
            Override Audit Log
            <span className="ml-0.5 rounded bg-recessed px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-secondary">
              {overrideHistory.length}
            </span>
          </button>
        </div>

        <span className="text-xs text-muted">
          {activeTab === 'cycles'
            ? 'Select any row to inspect lane telemetry'
            : 'Chronological manual override audit trail'}
        </span>
      </div>

      {/* Cycle History Panel */}
      {activeTab === 'cycles' && (
        <div id="panel-cycles" role="tabpanel" aria-labelledby="tab-cycles" className="space-y-4">
          <div className="ops-scroll overflow-x-auto rounded-xl border border-line/15">
            <table className="w-full min-w-[640px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-line/15 bg-recessed text-[11px] font-semibold uppercase tracking-wide text-muted">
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
                    <td colSpan={6} className="px-4 py-8 text-center text-muted">
                      No signal cycles recorded yet. Trigger an ML cycle to populate history.
                    </td>
                  </tr>
                ) : (
                  cycleHistory.map((item) => {
                    const isSelected = item.id === selectedCycleId;
                    const totalPcu = sumCyclePcu(item.payload);
                    return (
                      <tr
                        key={item.id}
                        className={`transition ${
                          isSelected ? 'bg-accent/10' : 'hover:bg-recessed/70'
                        }`}
                      >
                        <td className="px-4 py-2.5 font-mono text-primary">
                          {item.cycle_id}
                        </td>
                        <td className="px-4 py-2.5 font-mono tabular-nums text-secondary">
                          {formatTimestamp(item.created_at)}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex flex-wrap gap-1">
                            {item.payload?.priority_order?.map((lane) => (
                              <span
                                key={lane}
                                className="rounded border border-line/15 bg-inset px-1.5 py-0.5 font-mono text-[10px] text-secondary"
                              >
                                {LANE_SHORT[lane]}:{item.payload.lanes?.[lane]?.green_s ?? 0}s
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-primary">
                          {totalPcu.toFixed(1)}
                        </td>
                        <td className="px-4 py-2.5">
                          {item.fallback_mode ? (
                            <span className="rounded-full border border-signal-amber/40 bg-signal-amber/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-signal-amber-text">
                              Fallback
                            </span>
                          ) : (
                            <span className="rounded-full border border-signal-green/35 bg-signal-green/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-signal-green-text">
                              Adaptive
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedCycleId(isSelected ? null : item.id)
                            }
                            aria-expanded={isSelected}
                            className="inline-flex items-center gap-1 rounded-md border border-line/20 bg-inset px-2 py-1 text-[11px] font-medium text-secondary transition hover:border-accent/40 hover:text-primary"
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

          {selectedCycle && (
            <div className="rounded-xl border border-accent/25 bg-recessed p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-primary">
                  Cycle Breakdown —{' '}
                  <span className="font-mono text-accent">{selectedCycle.cycle_id}</span>
                </h3>
                <span className="font-mono text-[11px] tabular-nums text-muted">
                  Cycle: {selectedCycle.cycle_seconds}s · Yellow: {selectedCycle.payload.yellow_s}s ·
                  All-Red: {selectedCycle.payload.all_red_s}s
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {LANES.map((lane) => {
                  const data = selectedCycle.payload.lanes?.[lane];
                  const cam = selectedCycle.payload.data_quality?.camera_status?.[lane];
                  return (
                    <div
                      key={lane}
                      className="rounded-lg border border-line/15 bg-inset p-3 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-primary">
                          {LANE_LABELS[lane]}
                        </span>
                        <span
                          className={`font-mono text-[10px] uppercase ${
                            cam === 'error'
                              ? 'text-signal-red-text'
                              : 'text-signal-green-text'
                          }`}
                        >
                          {cam}
                        </span>
                      </div>
                      <div className="mt-2 space-y-1 font-mono text-[11px] tabular-nums text-secondary">
                        <div>
                          PCU: <span className="text-primary">{data?.pcu_score.toFixed(1)}</span>
                        </div>
                        <div>
                          Green:{' '}
                          <span className="text-signal-green-text">{data?.green_s}s</span> (Total{' '}
                          {data?.phase_total_s}s)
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
      {activeTab === 'overrides' && (
        <div
          id="panel-overrides"
          role="tabpanel"
          aria-labelledby="tab-overrides"
          className="ops-scroll overflow-x-auto rounded-xl border border-line/15"
        >
          <table className="w-full min-w-[640px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-line/15 bg-recessed text-[11px] font-semibold uppercase tracking-wide text-muted">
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
                  <td colSpan={6} className="px-4 py-8 text-center text-muted">
                    No manual overrides have been logged yet.
                  </td>
                </tr>
              ) : (
                overrideHistory.map((item) => (
                  <tr key={item.id} className="hover:bg-recessed/70">
                    <td className="px-4 py-2.5 font-mono font-semibold uppercase text-primary">
                      {item.lane}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-secondary">
                      {item.username || `#${item.user_id}`}
                    </td>
                    <td className="max-w-xs truncate px-4 py-2.5 text-primary" title={item.reason}>
                      {item.reason}
                    </td>
                    <td className="px-4 py-2.5">
                      {item.active ? (
                        <span className="rounded-full border border-signal-red/40 bg-signal-red/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-signal-red-text">
                          ACTIVE
                        </span>
                      ) : (
                        <span className="rounded-full border border-line/20 bg-inset px-2 py-0.5 font-mono text-[10px] text-muted">
                          Ended
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-secondary">
                      {formatTimestamp(item.started_at)}
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-muted">
                      {formatTimestamp(item.ended_at)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
