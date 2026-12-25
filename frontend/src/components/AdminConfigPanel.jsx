import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Lock,
  RotateCcw,
  Save,
  Settings2,
  Undo2,
} from 'lucide-react';
import { api } from '../api/client';
import {
  LANE_LABELS,
  LANES,
  VEHICLE_DISPLAY,
  VEHICLE_LABELS,
} from '../constants/traffic';
import { computeGreenPoolPreview } from '../lib/signalTimeline';
import { useTrafficStore } from '../store/useTrafficStore';

function buildTimingForm(timingJson) {
  return {
    cycle_seconds: timingJson?.cycle_seconds ?? 300,
    yellow_s: timingJson?.yellow_s ?? 4,
    all_red_s: timingJson?.all_red_s ?? 2,
    min_green_s: timingJson?.min_green_s ?? 15,
    max_green_s: timingJson?.max_green_s ?? 120,
    pcu_weights: {
      bicycle: timingJson?.pcu_weights?.bicycle ?? 0.2,
      car: timingJson?.pcu_weights?.car ?? 1.0,
      motorcycle: timingJson?.pcu_weights?.motorcycle ?? 0.5,
      bus: timingJson?.pcu_weights?.bus ?? 3.0,
      truck: timingJson?.pcu_weights?.truck ?? 3.5,
    },
  };
}

export default function AdminConfigPanel() {
  const user = useTrafficStore((s) => s.user);
  const config = useTrafficStore((s) => s.config);
  const snapshotVersion = useTrafficStore((s) => s.snapshotVersion);
  const isSavingConfig = useTrafficStore((s) => s.isSavingConfig);
  const saveZone = useTrafficStore((s) => s.saveZone);
  const saveTimingConfig = useTrafficStore((s) => s.saveTimingConfig);

  const isAdmin = user?.role === 'admin';

  const [selectedLane, setSelectedLane] = useState(LANES[0]);
  const [draftPoints, setDraftPoints] = useState([]);
  const [imgFailed, setImgFailed] = useState(false);
  const [timingForm, setTimingForm] = useState(() =>
    buildTimingForm(config?.timing_config_json)
  );

  // Sync draft points when selectedLane or saved zones change
  useEffect(() => {
    const saved = config?.zones_json?.[selectedLane];
    setDraftPoints(Array.isArray(saved) ? saved.map(([x, y]) => [x, y]) : []);
  }, [config?.zones_json, selectedLane]);

  // Reset snapshot error state when lane or snapshotVersion updates
  useEffect(() => {
    setImgFailed(false);
  }, [selectedLane, snapshotVersion]);

  // Sync timing form when server config updates
  useEffect(() => {
    if (config?.timing_config_json) {
      setTimingForm(buildTimingForm(config.timing_config_json));
    }
  }, [config?.timing_config_json]);

  const handleCanvasClick = (event) => {
    if (!isAdmin) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const nx = Math.round(
      Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)) * 10000
    ) / 10000;
    const ny = Math.round(
      Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)) * 10000
    ) / 10000;

    setDraftPoints((prev) => {
      if (prev.length >= 4) {
        return [[nx, ny]];
      }
      return [...prev, [nx, ny]];
    });
  };

  const handleZoneSave = async () => {
    if (!isAdmin || draftPoints.length !== 4) return;
    await saveZone(selectedLane, draftPoints);
  };

  const handleTimingFieldChange = (field, rawValue) => {
    const parsed = rawValue === '' ? '' : Number.parseInt(rawValue, 10);
    setTimingForm((prev) => ({ ...prev, [field]: parsed }));
  };

  const handleWeightChange = (label, rawValue) => {
    const parsed = rawValue === '' ? '' : Number.parseFloat(rawValue);
    setTimingForm((prev) => ({
      ...prev,
      pcu_weights: { ...prev.pcu_weights, [label]: parsed },
    }));
  };

  const poolPreview = computeGreenPoolPreview(timingForm);
  const weightsValid = VEHICLE_LABELS.every((label) => {
    const val = Number(timingForm.pcu_weights[label]);
    return Number.isFinite(val) && val >= 0;
  });
  const canSaveTiming = isAdmin && poolPreview.isValid && weightsValid && !isSavingConfig;

  const handleTimingSubmit = async (event) => {
    event.preventDefault();
    if (!canSaveTiming) return;
    await saveTimingConfig({
      cycle_seconds: Number(timingForm.cycle_seconds),
      yellow_s: Number(timingForm.yellow_s),
      all_red_s: Number(timingForm.all_red_s),
      min_green_s: Number(timingForm.min_green_s),
      max_green_s: Number(timingForm.max_green_s),
      pcu_weights: Object.fromEntries(
        VEHICLE_LABELS.map((label) => [label, Number(timingForm.pcu_weights[label])])
      ),
    });
  };

  const svgPointsAttr = draftPoints
    .map(([x, y]) => `${Math.round(x * 1000)},${Math.round(y * 1000)}`)
    .join(' ');

  return (
    <section
      aria-label="Admin Junction Configuration"
      className="rounded-2xl border border-line/15 bg-card p-5"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Settings2 className="h-4 w-4 text-accent" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-primary">
            Junction Configuration — Waiting Zones &amp; Timing Rules
          </h2>
        </div>

        {!isAdmin && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line/20 bg-recessed px-3 py-1 text-xs text-muted">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            Read-only · Sign in as <span className="font-mono text-secondary">admin</span> to edit
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Waiting Zone Polygon Editor */}
        <div className="space-y-3 rounded-xl border border-line/15 bg-recessed p-4 xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-secondary">
                Waiting-Zone Polygon Editor
              </h3>
              <p className="mt-0.5 text-xs text-muted">
                {isAdmin
                  ? 'Click 4 clockwise corners on the lane frame to define the waiting zone.'
                  : 'Normalized 0.0–1.0 detection polygon currently active for this lane.'}
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-line/15 bg-inset p-0.5">
              {LANES.map((lane) => (
                <button
                  key={lane}
                  type="button"
                  onClick={() => setSelectedLane(lane)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                    selectedLane === lane
                      ? 'bg-card text-accent'
                      : 'text-muted hover:text-secondary'
                  }`}
                >
                  {LANE_LABELS[lane]}
                </button>
              ))}
            </div>
          </div>

          <div
            onClick={handleCanvasClick}
            className={`relative aspect-video w-full overflow-hidden rounded-xl border border-line/20 bg-inset ${
              isAdmin ? 'cursor-crosshair' : 'cursor-default'
            }`}
          >
            {!imgFailed ? (
              <img
                src={api.getSnapshotUrl(selectedLane, snapshotVersion)}
                alt={`${LANE_LABELS[selectedLane]} waiting-zone reference frame`}
                onError={() => setImgFailed(true)}
                className="h-full w-full select-none object-cover"
                draggable={false}
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-inset">
                <div className="text-center">
                  <p className="font-mono text-xs text-secondary">
                    16:9 Normalized Calibration Grid ({LANE_LABELS[selectedLane]})
                  </p>
                  <p className="mt-1 text-[11px] text-muted">
                    Run a cycle to overlay directly on the live camera snapshot
                  </p>
                </div>
              </div>
            )}

            <svg
              viewBox="0 0 1000 1000"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden="true"
            >
              {/* Subtle reference grid when no snapshot */}
              {imgFailed &&
                [250, 500, 750].map((pos) => (
                  <g key={pos}>
                    <line
                      x1={pos}
                      y1={0}
                      x2={pos}
                      y2={1000}
                      stroke="rgb(var(--border-color) / 0.14)"
                      strokeWidth="2"
                    />
                    <line
                      x1={0}
                      y1={pos}
                      x2={1000}
                      y2={pos}
                      stroke="rgb(var(--border-color) / 0.14)"
                      strokeWidth="2"
                    />
                  </g>
                ))}

              {draftPoints.length >= 3 && (
                <polygon
                  points={svgPointsAttr}
                  fill="rgb(var(--accent) / 0.18)"
                  stroke="rgb(var(--accent) / 0.95)"
                  strokeWidth="4"
                />
              )}
              {draftPoints.length === 2 && (
                <polyline
                  points={svgPointsAttr}
                  fill="none"
                  stroke="rgb(var(--accent) / 0.95)"
                  strokeWidth="4"
                />
              )}
              {draftPoints.map(([x, y], idx) => (
                <g key={`${idx}-${x}-${y}`}>
                  <circle
                    cx={Math.round(x * 1000)}
                    cy={Math.round(y * 1000)}
                    r="14"
                    fill="rgb(var(--bg-inset))"
                    stroke="rgb(var(--accent))"
                    strokeWidth="4"
                  />
                  <text
                    x={Math.round(x * 1000)}
                    y={Math.round(y * 1000) + 5}
                    textAnchor="middle"
                    fill="rgb(var(--text-primary))"
                    fontSize="16"
                    fontWeight="700"
                    fontFamily="monospace"
                  >
                    {idx + 1}
                  </text>
                </g>
              ))}
            </svg>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-mono text-[11px] tabular-nums text-muted">
              Points ({draftPoints.length}/4):{' '}
              <span className="text-secondary">
                {draftPoints.length > 0
                  ? draftPoints.map(([x, y]) => `[${x.toFixed(2)}, ${y.toFixed(2)}]`).join(' ')
                  : 'None'}
              </span>
            </div>

            {isAdmin && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDraftPoints((prev) => prev.slice(0, -1))}
                  disabled={draftPoints.length === 0}
                  className="inline-flex items-center gap-1 rounded-lg border border-line/20 bg-inset px-2.5 py-1.5 text-xs text-secondary transition hover:text-primary disabled:opacity-40"
                >
                  <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Undo
                </button>
                <button
                  type="button"
                  onClick={() => setDraftPoints([])}
                  className="inline-flex items-center gap-1 rounded-lg border border-line/20 bg-inset px-2.5 py-1.5 text-xs text-secondary transition hover:text-primary"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear
                </button>
                <button
                  type="button"
                  onClick={handleZoneSave}
                  disabled={draftPoints.length !== 4 || isSavingConfig}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-fg transition hover:bg-accent/90 disabled:opacity-40"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  Save {LANE_LABELS[selectedLane]} Zone
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Timing & PCU Config Form */}
        <form
          onSubmit={handleTimingSubmit}
          className="flex flex-col justify-between space-y-4 rounded-xl border border-line/15 bg-recessed p-4 xl:col-span-5"
        >
          <div className="space-y-4">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-secondary">
                Cycle Timing &amp; PCU Weights
              </h3>
              <p className="mt-0.5 text-xs text-muted">
                Validated against Section 5 green-pool safety bounds before saving.
              </p>
            </div>

            {/* Cycle timing numbers */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[
                { key: 'cycle_seconds', label: 'Cycle (s)', min: 20 },
                { key: 'yellow_s', label: 'Yellow (s)', min: 0 },
                { key: 'all_red_s', label: 'All-Red (s)', min: 0 },
                { key: 'min_green_s', label: 'Min Green (s)', min: 1 },
                { key: 'max_green_s', label: 'Max Green (s)', min: 1 },
              ].map(({ key, label, min }) => (
                <div key={key}>
                  <label
                    htmlFor={`timing-${key}`}
                    className="mb-1 block text-[11px] font-medium text-secondary"
                  >
                    {label}
                  </label>
                  <input
                    id={`timing-${key}`}
                    type="number"
                    min={min}
                    step={1}
                    required
                    disabled={!isAdmin}
                    value={timingForm[key]}
                    onChange={(e) => handleTimingFieldChange(key, e.target.value)}
                    className="field-input w-full rounded-lg border border-line/20 bg-inset px-2.5 py-1.5 font-mono text-xs tabular-nums text-primary disabled:opacity-65"
                  />
                </div>
              ))}
            </div>

            {/* Live Green Pool Preview */}
            <div
              className={`rounded-lg border px-3 py-2 font-mono text-xs tabular-nums ${
                poolPreview.isValid
                  ? 'border-signal-green/35 bg-signal-green/10 text-signal-green-text'
                  : 'border-signal-red/40 bg-signal-red/15 text-signal-red-text'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Green Pool (G_total):{' '}
                  {Number.isFinite(poolPreview.greenPool)
                    ? `${poolPreview.greenPool}s`
                    : 'Invalid'}
                </span>
                <span className="text-[11px]">
                  Clearance: {Number.isFinite(poolPreview.clearanceTotal) ? `${poolPreview.clearanceTotal}s` : '—'}
                </span>
              </div>
              <p className="mt-1 text-[11px] opacity-90">
                Allowed range: [
                {Number.isFinite(poolPreview.minRequired) ? poolPreview.minRequired : '—'}s,{' '}
                {Number.isFinite(poolPreview.maxAllowed) ? poolPreview.maxAllowed : '—'}s]
                {!poolPreview.isValid && ' — adjust cycle or min/max green bounds'}
              </p>
            </div>

            {/* PCU Weights */}
            <div>
              <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted">
                PCU Weights
              </h4>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {VEHICLE_LABELS.map((label) => (
                  <div key={label}>
                    <label
                      htmlFor={`pcu-${label}`}
                      className="mb-1 block text-[11px] font-medium text-secondary"
                    >
                      {VEHICLE_DISPLAY[label].label}
                    </label>
                    <input
                      id={`pcu-${label}`}
                      type="number"
                      min={0}
                      step={0.1}
                      required
                      disabled={!isAdmin}
                      value={timingForm.pcu_weights[label]}
                      onChange={(e) => handleWeightChange(label, e.target.value)}
                      className="field-input w-full rounded-lg border border-line/20 bg-inset px-2.5 py-1.5 font-mono text-xs tabular-nums text-primary disabled:opacity-65"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {isAdmin && (
            <button
              type="submit"
              disabled={!canSaveTiming}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-fg transition hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              {isSavingConfig ? 'Saving Configuration...' : 'Save Timing & PCU Config'}
            </button>
          )}
        </form>
      </div>
    </section>
  );
}
