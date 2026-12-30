import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Film,
  Loader2,
  Lock,
  RefreshCw,
  RotateCcw,
  Save,
  Settings2,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { api } from '../../api/client';
import {
  LANE_LABELS,
  LANES,
  VEHICLE_DISPLAY,
  VEHICLE_LABELS,
} from '../../constants/traffic';
import {
  DEFAULT_LED_SEGMENTS,
  DEFAULT_PCU_SCALE_MAX,
  MAX_PCU_WEIGHT,
  clampNormalizedCoord,
  computePcuComparator,
  formatClipFileSize,
  segmentToPcuWeight,
  summarizeClipReadiness,
  validateClipUploadFile,
} from '../../lib/adminConfigV2';
import { computeGreenPoolPreview } from '../../lib/signalTimeline';
import { useTrafficStore } from '../../store/useTrafficStore';

const TIMING_ROW_PRIMARY = Object.freeze([
  { key: 'cycle_seconds', label: 'Cycle (s)', min: 20 },
  { key: 'yellow_s', label: 'Yellow (s)', min: 0 },
  { key: 'all_red_s', label: 'All-Red (s)', min: 0 },
]);

const TIMING_ROW_BOUNDS = Object.freeze([
  { key: 'min_green_s', label: 'Min Green (s)', min: 1 },
  { key: 'max_green_s', label: 'Max Green (s)', min: 1 },
]);

const LED_SEGMENT_INDICES = Object.freeze(
  Array.from({ length: DEFAULT_LED_SEGMENTS }, (_, idx) => idx + 1)
);

const TIER_SEGMENT_CLASS = Object.freeze({
  low: 'hw-led-seg-low',
  mid: 'hw-led-seg-mid',
  high: 'hw-led-seg-high',
});

function buildTimingForm(timingJson) {
  return {
    cycle_seconds: timingJson?.cycle_seconds ?? 300,
    yellow_s: timingJson?.yellow_s ?? 4,
    all_red_s: timingJson?.all_red_s ?? 2,
    min_green_s: timingJson?.min_green_s ?? 15,
    max_green_s: timingJson?.max_green_s ?? 120,
    pcu_weights: {
      bicycle: String(timingJson?.pcu_weights?.bicycle ?? 0.2),
      car: String(timingJson?.pcu_weights?.car ?? 1.0),
      motorcycle: String(timingJson?.pcu_weights?.motorcycle ?? 0.5),
      bus: String(timingJson?.pcu_weights?.bus ?? 3.0),
      truck: String(timingJson?.pcu_weights?.truck ?? 3.5),
    },
  };
}

function clonePoints(points) {
  return Array.isArray(points) ? points.map(([x, y]) => [x, y]) : [];
}

function arePointsEqual(a, b) {
  if (a.length !== b.length) return false;
  return a.every(
    ([ax, ay], idx) =>
      Math.abs(ax - b[idx][0]) < 1e-6 && Math.abs(ay - b[idx][1]) < 1e-6
  );
}

function isTimingFormEqual(current, baseline) {
  const scalarFields = [
    'cycle_seconds',
    'yellow_s',
    'all_red_s',
    'min_green_s',
    'max_green_s',
  ];
  for (const field of scalarFields) {
    if (String(current[field]) !== String(baseline[field])) {
      return false;
    }
  }
  for (const label of VEHICLE_LABELS) {
    if (String(current.pcu_weights[label]) !== String(baseline.pcu_weights[label])) {
      return false;
    }
  }
  return true;
}

function formatPcuStep(nextVal) {
  const clamped = Math.max(0, Math.min(MAX_PCU_WEIGHT, Math.round(nextVal * 10) / 10));
  return String(clamped);
}

export default function AdminConfigPanelV2() {
  const user = useTrafficStore((s) => s.user);
  const token = useTrafficStore((s) => s.token);
  const config = useTrafficStore((s) => s.config);
  const snapshotVersion = useTrafficStore((s) => s.snapshotVersion);
  const isSavingConfig = useTrafficStore((s) => s.isSavingConfig);
  const saveZone = useTrafficStore((s) => s.saveZone);
  const saveTimingConfig = useTrafficStore((s) => s.saveTimingConfig);
  const bumpSnapshotVersion = useTrafficStore((s) => s.bumpSnapshotVersion);
  const pushNotice = useTrafficStore((s) => s.pushNotice);

  const isAdmin = user?.role === 'admin';

  const [selectedLane, setSelectedLane] = useState(LANES[0]);
  const [draftPoints, setDraftPoints] = useState([]);
  const [draggingIndex, setDraggingIndex] = useState(null);
  const [imgFailed, setImgFailed] = useState(false);
  const [snapshotRetryNonce, setSnapshotRetryNonce] = useState(0);
  const [focusedChannel, setFocusedChannel] = useState(null);
  const [timingForm, setTimingForm] = useState(() =>
    buildTimingForm(config?.timing_config_json)
  );
  const [clipsByLane, setClipsByLane] = useState({});
  const [isLoadingClips, setIsLoadingClips] = useState(true);
  const [busyLaneAction, setBusyLaneAction] = useState(null);
  const [isClearingAll, setIsClearingAll] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [clipError, setClipError] = useState(null);

  const canvasRef = useRef(null);
  const activeDragIndexRef = useRef(null);
  const suppressNextClickRef = useRef(false);
  const meterRefs = useRef({});
  const fileInputRefs = useRef({});

  // Load 4-lane video clip readiness on mount / auth change
  useEffect(() => {
    let cancelled = false;
    setIsLoadingClips(true);
    api
      .getLaneClips(token)
      .then((res) => {
        if (!cancelled && res?.clips) {
          setClipsByLane(res.clips);
          setClipError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setClipError(err?.message || 'Unable to load lane clip status.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingClips(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  // Sync draft points when selectedLane or saved zones change
  useEffect(() => {
    setDraftPoints(clonePoints(config?.zones_json?.[selectedLane]));
    activeDragIndexRef.current = null;
    suppressNextClickRef.current = false;
    setDraggingIndex(null);
  }, [config?.zones_json, selectedLane]);

  // Reset snapshot error state whenever lane or snapshotVersion updates
  useEffect(() => {
    setImgFailed(false);
    setSnapshotRetryNonce(0);
  }, [selectedLane, snapshotVersion]);

  // Sync timing form when server config updates
  useEffect(() => {
    if (config?.timing_config_json) {
      setTimingForm(buildTimingForm(config.timing_config_json));
    }
  }, [config?.timing_config_json]);

  const clipReadiness = useMemo(
    () => summarizeClipReadiness(clipsByLane),
    [clipsByLane]
  );

  useEffect(() => {
    if (clipReadiness.loadedCount === 0 && confirmClearAll) {
      setConfirmClearAll(false);
    }
  }, [clipReadiness.loadedCount, confirmClearAll]);

  const isAnyClipBusy = Boolean(busyLaneAction) || isClearingAll;

  const handleOpenLanePicker = (lane) => {
    if (!isAdmin || isAnyClipBusy) return;
    setConfirmClearAll(false);
    fileInputRefs.current[lane]?.click();
  };

  const handleLaneFileChange = async (lane, event) => {
    const file = event.target.files?.[0] ?? null;
    event.target.value = '';
    if (!file || !isAdmin) return;

    setConfirmClearAll(false);
    setClipError(null);

    const validation = validateClipUploadFile(file);
    if (!validation.valid) {
      setClipError(validation.error);
      pushNotice('error', validation.error);
      return;
    }

    setBusyLaneAction({ lane, mode: 'upload' });
    try {
      const result = await api.uploadLaneClip(lane, file, token);
      if (result?.clips) {
        setClipsByLane(result.clips);
      }
      setImgFailed(false);
      bumpSnapshotVersion();
      pushNotice(
        'success',
        `${LANE_LABELS[lane]} lane clip updated. Adjust waiting zone if needed, then run an ML cycle.`
      );
    } catch (err) {
      const message = err?.message || `Failed to upload ${LANE_LABELS[lane]} lane clip.`;
      setClipError(message);
      pushNotice('error', message);
    } finally {
      setBusyLaneAction(null);
    }
  };

  const handleClearLaneClip = async (lane) => {
    if (!isAdmin || isAnyClipBusy || !clipsByLane?.[lane]?.present) return;
    setConfirmClearAll(false);
    setClipError(null);
    setBusyLaneAction({ lane, mode: 'clear' });
    try {
      const result = await api.deleteLaneClip(lane, token);
      if (result?.clips) {
        setClipsByLane(result.clips);
      }
      bumpSnapshotVersion();
      pushNotice('info', `${LANE_LABELS[lane]} lane clip cleared.`);
    } catch (err) {
      const message = err?.message || `Failed to clear ${LANE_LABELS[lane]} lane clip.`;
      setClipError(message);
      pushNotice('error', message);
    } finally {
      setBusyLaneAction(null);
    }
  };

  const handleConfirmClearAll = async () => {
    if (!isAdmin || isAnyClipBusy || clipReadiness.loadedCount === 0) return;
    setClipError(null);
    setIsClearingAll(true);
    try {
      const result = await api.clearAllLaneClips(token);
      if (result?.clips) {
        setClipsByLane(result.clips);
      }
      setConfirmClearAll(false);
      bumpSnapshotVersion();
      pushNotice('info', 'All 4 lane clips cleared.');
    } catch (err) {
      const message = err?.message || 'Failed to clear lane clips.';
      setClipError(message);
      pushNotice('error', message);
    } finally {
      setIsClearingAll(false);
    }
  };

  const savedPoints = useMemo(
    () => clonePoints(config?.zones_json?.[selectedLane]),
    [config?.zones_json, selectedLane]
  );
  const baselineTimingForm = useMemo(
    () => buildTimingForm(config?.timing_config_json),
    [config?.timing_config_json]
  );

  const isZoneDirty = !arePointsEqual(draftPoints, savedPoints);
  const isTimingDirty = !isTimingFormEqual(timingForm, baselineTimingForm);
  const hasUnsavedChanges = isZoneDirty || isTimingDirty;

  const pcuComparator = useMemo(
    () => computePcuComparator(timingForm.pcu_weights, DEFAULT_LED_SEGMENTS),
    [timingForm.pcu_weights]
  );

  const pcuScaleMax = useMemo(() => {
    const peak = Math.max(
      ...VEHICLE_LABELS.map((label) => pcuComparator[label]?.value ?? 0)
    );
    return peak > 0 ? peak : DEFAULT_PCU_SCALE_MAX;
  }, [pcuComparator]);

  // Focused-only wheel adjustment on LED comparator channels (non-passive so scrolling stays safe)
  useEffect(() => {
    if (!isAdmin || !focusedChannel) return undefined;
    const node = meterRefs.current[focusedChannel];
    if (!node) return undefined;

    const handleWheel = (event) => {
      if (document.activeElement !== node) return;
      event.preventDefault();
      const delta = event.deltaY < 0 ? 0.1 : -0.1;
      setTimingForm((prev) => {
        const current = Number(prev.pcu_weights[focusedChannel]);
        const base = Number.isFinite(current) && current >= 0 ? current : 0;
        return {
          ...prev,
          pcu_weights: {
            ...prev.pcu_weights,
            [focusedChannel]: formatPcuStep(base + delta),
          },
        };
      });
    };

    node.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      node.removeEventListener('wheel', handleWheel);
    };
  }, [focusedChannel, isAdmin]);

  const pointFromPointerEvent = (event) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return null;
    return [
      clampNormalizedCoord((event.clientX - rect.left) / rect.width),
      clampNormalizedCoord((event.clientY - rect.top) / rect.height),
    ];
  };

  const handleCanvasClick = (event) => {
    if (!isAdmin) return;
    if (suppressNextClickRef.current || activeDragIndexRef.current !== null) {
      suppressNextClickRef.current = false;
      return;
    }

    const point = pointFromPointerEvent(event);
    if (!point) return;

    setDraftPoints((prev) => {
      if (prev.length >= 4) {
        return [point];
      }
      return [...prev, point];
    });
  };

  const handleVertexPointerDown = (event, idx) => {
    if (!isAdmin) return;
    event.stopPropagation();
    event.preventDefault();
    activeDragIndexRef.current = idx;
    suppressNextClickRef.current = true;
    setDraggingIndex(idx);
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const handleVertexPointerMove = (event, idx) => {
    if (!isAdmin || activeDragIndexRef.current !== idx) return;
    event.stopPropagation();
    const point = pointFromPointerEvent(event);
    if (!point) return;

    setDraftPoints((prev) => {
      if (idx < 0 || idx >= prev.length) return prev;
      const next = prev.slice();
      next[idx] = point;
      return next;
    });
  };

  const handleVertexPointerEnd = (event, idx) => {
    if (activeDragIndexRef.current !== idx) return;
    event.stopPropagation();
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    activeDragIndexRef.current = null;
    setDraggingIndex(null);
    // Clear post-drag click guard on next frame so a subsequent intentional click still registers
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
        suppressNextClickRef.current = false;
      });
    } else {
      suppressNextClickRef.current = false;
    }
  };

  const handleVertexClick = (event) => {
    event.stopPropagation();
  };

  const handleZoneSave = async () => {
    if (!isAdmin || draftPoints.length !== 4) return;
    await saveZone(selectedLane, draftPoints);
  };

  const handleResetAll = () => {
    if (!isAdmin) return;
    setDraftPoints(clonePoints(config?.zones_json?.[selectedLane]));
    setTimingForm(buildTimingForm(config?.timing_config_json));
    activeDragIndexRef.current = null;
    suppressNextClickRef.current = false;
    setDraggingIndex(null);
  };

  const handleTimingFieldChange = (field, rawValue) => {
    const parsed = rawValue === '' ? '' : Number.parseInt(rawValue, 10);
    setTimingForm((prev) => ({ ...prev, [field]: parsed }));
  };

  const handleWeightChange = (label, rawValue) => {
    setTimingForm((prev) => ({
      ...prev,
      pcu_weights: { ...prev.pcu_weights, [label]: rawValue },
    }));
  };

  const handleSegmentClick = (label, segmentIndex) => {
    if (!isAdmin) return;
    const nextWeight = segmentToPcuWeight(
      segmentIndex,
      DEFAULT_LED_SEGMENTS,
      pcuScaleMax
    );
    handleWeightChange(label, String(nextWeight));
  };

  const handleMeterKeyDown = (event, label) => {
    if (!isAdmin) return;
    const current = Number(timingForm.pcu_weights[label]);
    const base = Number.isFinite(current) && current >= 0 ? current : 0;

    let nextValue = null;
    if (event.key === 'ArrowUp' || event.key === 'ArrowRight') {
      nextValue = base + 0.1;
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') {
      nextValue = base - 0.1;
    } else if (event.key === 'PageUp') {
      nextValue = base + 0.5;
    } else if (event.key === 'PageDown') {
      nextValue = base - 0.5;
    } else if (event.key === 'Home') {
      nextValue = 0;
    } else if (event.key === 'End') {
      nextValue = pcuScaleMax;
    } else {
      return;
    }

    event.preventDefault();
    handleWeightChange(label, formatPcuStep(nextValue));
  };

  const poolPreview = computeGreenPoolPreview(timingForm);
  const weightsValid = VEHICLE_LABELS.every((label) => {
    const raw = timingForm.pcu_weights[label];
    if (raw === '' || raw === null || raw === undefined) return false;
    const val = Number(raw);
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

  const effectiveSnapshotVersion = snapshotRetryNonce
    ? `${snapshotVersion || '0'}-${snapshotRetryNonce}`
    : snapshotVersion;

  const svgPointsAttr = draftPoints
    .map(([x, y]) => `${Math.round(x * 1000)},${Math.round(y * 1000)}`)
    .join(' ');

  return (
    <section aria-label="Admin Junction Configuration" className="relative pt-8">
      {/* Top-right upright tapered stub antenna with glowing mint tip stripe */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-6 top-1 z-0 h-8 w-5 sm:right-8"
      >
        <div className="hw-antenna-tapered relative h-full w-full">
          <span className="absolute left-1/2 top-[5px] block h-[3px] w-2.5 -translate-x-1/2 rounded-full bg-hw-trace-mint shadow-[0_0_8px_rgb(var(--hw-trace-mint)/0.9)]" />
        </div>
      </div>

      {/* Left-flank decorative 3-piece hardware knob assembly (hidden below sm) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-full top-[76px] z-0 -mr-[1px] hidden flex-col items-end gap-3 sm:flex"
      >
        <span className="hw-flank-tab block h-5 w-[9px] rounded-l-md border border-r-0 border-line/25" />
        <span className="hw-thumbwheel-left block h-14 w-[14px] rounded-l-md border border-r-0 border-line/30" />
        <span className="hw-flank-tab block h-5 w-[9px] rounded-l-md border border-r-0 border-line/25" />
      </div>

      {/* Right-flank decorative slate latch tab (hidden below sm) */}
      <div
        aria-hidden="true"
        className="hw-flank-latch-right pointer-events-none absolute left-full top-[104px] z-0 -ml-[1px] hidden h-16 w-[12px] rounded-r-lg border border-l-0 border-line/25 sm:block"
      />

      {/* Unified machined hardware chassis */}
      <div className="hw-chassis-surface relative z-[1] rounded-2xl border border-line/20 p-4 sm:p-5">
        {/* Top Header Strip */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-line/15 pb-3.5">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-widest text-muted">
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full border border-line/35 bg-hw-oled shadow-inner"
              />
              <span>CFG-TX // CALIBRATION DECK</span>
            </div>
            <div className="flex items-center gap-2">
              <Settings2 className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              <h2 className="text-sm font-semibold tracking-tight text-primary">
                Junction Configuration — Waiting Zones &amp; Timing Rules
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isAdmin ? (
              <>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-signal-green/40 bg-signal-green/10 px-3 py-1 text-xs font-medium text-signal-green-text">
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-signal-green signal-glow-green"
                  />
                  Admin edit mode
                </span>
                <button
                  type="button"
                  onClick={handleResetAll}
                  disabled={!hasUnsavedChanges || isSavingConfig}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line/20 bg-hw-keycap px-2.5 py-1 text-xs font-medium text-secondary transition hover:border-line/40 hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reset
                </button>
              </>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line/20 bg-hw-oled px-3 py-1 text-xs text-muted">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                Read-only · Sign in as <span className="font-mono text-secondary">admin</span> to
                edit
              </span>
            )}

            {/* Twin vertical Mint + Amber bezel stripes on upper-right corner */}
            <div aria-hidden="true" className="flex items-center gap-1 pl-1">
              <span className="block h-5 w-[5px] rounded-[2px] bg-hw-trace-mint shadow-[0_0_6px_rgb(var(--hw-trace-mint)/0.6)]" />
              <span className="block h-5 w-[5px] rounded-[2px] bg-hw-trace-amber shadow-[0_0_6px_rgb(var(--hw-trace-amber)/0.6)]" />
            </div>
          </div>
        </div>

        {/* Recessed OLED Hardware Bay: CAM-SRC // LANE VIDEO FEEDS */}
        <div className="mb-5 rounded-xl border border-line/20 bg-hw-oled/75 p-3.5 sm:p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5 border-b border-line/15 pb-3">
            <div className="min-w-0 space-y-0.5">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-widest text-muted">
                CAM-SRC // LANE VIDEO FEEDS
              </div>
              <div className="flex items-center gap-2">
                <Film className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
                <h3 className="text-xs font-semibold tracking-tight text-primary">
                  Lane Video Feeds
                </h3>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums ${
                  clipReadiness.allLoaded
                    ? 'border-signal-green/35 bg-signal-green/10 text-signal-green-text'
                    : 'border-line/20 bg-hw-oled text-secondary'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${
                    clipReadiness.allLoaded ? 'bg-signal-green' : 'bg-muted'
                  }`}
                />
                {isLoadingClips
                  ? 'CHECKING...'
                  : `${clipReadiness.loadedCount}/${clipReadiness.totalCount} LOADED`}
              </span>

              {isAdmin &&
                (confirmClearAll ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleConfirmClearAll}
                      disabled={isAnyClipBusy || clipReadiness.loadedCount === 0}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-signal-red/45 bg-signal-red/15 px-2.5 py-1 font-mono text-[11px] font-semibold text-signal-red-text transition hover:bg-signal-red/25 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {isClearingAll ? (
                        <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                      ) : (
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                      )}
                      {isClearingAll ? 'Clearing...' : 'Confirm Clear All'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearAll(false)}
                      disabled={isClearingAll}
                      className="inline-flex items-center rounded-lg border border-line/20 bg-hw-keycap px-2.5 py-1 font-mono text-[11px] font-medium text-secondary transition hover:border-line/40 hover:text-primary disabled:opacity-45"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(true)}
                    disabled={
                      clipReadiness.loadedCount === 0 ||
                      isAnyClipBusy ||
                      isLoadingClips
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-line/20 bg-hw-keycap px-2.5 py-1 font-mono text-[11px] font-medium text-secondary transition hover:border-signal-red/40 hover:text-signal-red-text disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    Clear All
                  </button>
                ))}
            </div>
          </div>

          {clipError && (
            <div
              role="alert"
              className="mb-3 flex items-start justify-between gap-2 rounded-lg border border-signal-red/40 bg-signal-red/10 px-3 py-2 text-xs text-signal-red-text"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{clipError}</span>
              </div>
              <button
                type="button"
                onClick={() => setClipError(null)}
                aria-label="Dismiss clip error"
                className="rounded p-0.5 text-signal-red-text/80 transition hover:text-signal-red-text"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {LANES.map((lane) => {
              const clip = clipsByLane?.[lane];
              const isPresent = Boolean(clip?.present);
              const isLaneUploading =
                busyLaneAction?.lane === lane && busyLaneAction?.mode === 'upload';
              const isLaneClearing =
                (busyLaneAction?.lane === lane && busyLaneAction?.mode === 'clear') ||
                (isClearingAll && isPresent);
              const isLaneBusy = isLaneUploading || isLaneClearing;

              return (
                <div
                  key={lane}
                  className="flex flex-col justify-between gap-2.5 rounded-lg border border-line/20 bg-hw-oled p-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold uppercase tracking-wider text-primary">
                        {LANE_LABELS[lane]}
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${
                          isPresent
                            ? 'border-signal-green/35 bg-signal-green/10 text-signal-green-text'
                            : 'border-line/20 bg-hw-keycap/60 text-muted'
                        }`}
                      >
                        {isPresent ? 'LOADED' : 'EMPTY'}
                      </span>
                    </div>

                    <div className="min-h-[18px] font-mono text-[11px] tabular-nums">
                      {isLaneBusy ? (
                        <span className="inline-flex items-center gap-1.5 text-accent">
                          <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                          {isLaneUploading ? 'Uploading...' : 'Clearing...'}
                        </span>
                      ) : isPresent ? (
                        <span
                          className="block truncate text-secondary"
                          title={`${clip.filename} · ${formatClipFileSize(clip.size_bytes)}`}
                        >
                          {clip.filename} · {formatClipFileSize(clip.size_bytes)}
                        </span>
                      ) : (
                        <span className="text-muted">No clip loaded</span>
                      )}
                    </div>
                  </div>

                  {isAdmin && (
                    <div className="flex items-center gap-1.5 pt-0.5">
                      <input
                        ref={(el) => {
                          fileInputRefs.current[lane] = el;
                        }}
                        type="file"
                        accept="video/mp4,.mp4"
                        aria-label={`Upload ${LANE_LABELS[lane]} lane MP4 clip`}
                        onChange={(e) => handleLaneFileChange(lane, e)}
                        className="sr-only"
                      />
                      <button
                        type="button"
                        onClick={() => handleOpenLanePicker(lane)}
                        disabled={isAnyClipBusy}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-line/20 bg-hw-keycap px-2.5 py-1.5 font-mono text-[11px] font-medium text-primary transition hover:border-accent/45 hover:text-accent disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <Upload className="h-3 w-3 shrink-0" aria-hidden="true" />
                        {isPresent ? 'Replace Clip' : 'Add Clip'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleClearLaneClip(lane)}
                        disabled={!isPresent || isAnyClipBusy}
                        aria-label={`Clear ${LANE_LABELS[lane]} lane clip`}
                        title={`Clear ${LANE_LABELS[lane]} lane clip`}
                        className="inline-flex items-center justify-center rounded-md border border-line/20 bg-hw-keycap px-2 py-1.5 text-secondary transition hover:border-signal-red/40 hover:text-signal-red-text disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Two-Column V1 Proportions */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.15fr_1fr]">
          {/* Left Column — Waiting-Zone Polygon Editor */}
          <div className="flex flex-col justify-between space-y-3 rounded-xl border border-line/15 bg-hw-oled/45 p-3.5 sm:p-4">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-secondary">
                    Waiting-Zone Polygon Editor
                  </h3>
                  <p className="mt-0.5 text-xs text-muted">
                    {isAdmin
                      ? 'Click 4 clockwise corners or drag vertex handles to calibrate the waiting zone.'
                      : 'Normalized 0.0–1.0 detection polygon currently active for this lane.'}
                  </p>
                </div>

                {/* Lane selector segmented switch */}
                <div
                  role="group"
                  aria-label="Select approach lane"
                  className="inline-flex rounded-lg border border-line/20 bg-hw-oled p-0.5"
                >
                  {LANES.map((lane) => (
                    <button
                      key={lane}
                      type="button"
                      aria-pressed={selectedLane === lane}
                      onClick={() => setSelectedLane(lane)}
                      className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
                        selectedLane === lane
                          ? 'bg-hw-keycap text-accent shadow-sm'
                          : 'text-muted hover:text-secondary'
                      }`}
                    >
                      {LANE_LABELS[lane]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Recessed dark OLED monitor bezel */}
              <div className="hw-oled-bay rounded-xl border border-line/20 bg-hw-oled p-1.5">
                <div
                  ref={canvasRef}
                  onClick={handleCanvasClick}
                  className={`relative aspect-video w-full overflow-hidden rounded-lg bg-hw-oled ${
                    isAdmin ? 'cursor-crosshair' : 'cursor-default'
                  }`}
                >
                  {!imgFailed ? (
                    <img
                      key={`${selectedLane}-${effectiveSnapshotVersion}`}
                      src={api.getSnapshotUrl(selectedLane, effectiveSnapshotVersion)}
                      alt={`${LANE_LABELS[selectedLane]} waiting-zone reference frame`}
                      onError={() => setImgFailed(true)}
                      className="h-full w-full select-none object-cover"
                      draggable={false}
                    />
                  ) : (
                    <div className="hw-no-signal-grid flex h-full w-full flex-col items-center justify-center gap-2 px-4 text-center">
                      <p className="font-mono text-xs text-secondary">
                        16:9 Normalized Calibration Grid ({LANE_LABELS[selectedLane]})
                      </p>
                      <p className="text-[11px] text-muted">
                        Run a cycle to overlay directly on the live camera snapshot
                      </p>
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          setImgFailed(false);
                          setSnapshotRetryNonce((n) => n + 1);
                        }}
                        className="mt-1 inline-flex items-center gap-1 rounded-md border border-line/20 bg-hw-keycap/85 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-secondary transition hover:border-accent/45 hover:text-primary"
                      >
                        <RefreshCw className="h-3 w-3" aria-hidden="true" />
                        Retry feed
                      </button>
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
                    {draftPoints.map(([x, y], idx) => {
                      const cx = Math.round(x * 1000);
                      const cy = Math.round(y * 1000);
                      const isDragging = draggingIndex === idx;
                      return (
                        <g
                          key={idx}
                          onClick={isAdmin ? handleVertexClick : undefined}
                          onPointerDown={
                            isAdmin ? (e) => handleVertexPointerDown(e, idx) : undefined
                          }
                          onPointerMove={
                            isAdmin ? (e) => handleVertexPointerMove(e, idx) : undefined
                          }
                          onPointerUp={
                            isAdmin ? (e) => handleVertexPointerEnd(e, idx) : undefined
                          }
                          onPointerCancel={
                            isAdmin ? (e) => handleVertexPointerEnd(e, idx) : undefined
                          }
                          className={
                            isAdmin
                              ? isDragging
                                ? 'pointer-events-auto cursor-grabbing'
                                : 'pointer-events-auto cursor-grab'
                              : 'pointer-events-none'
                          }
                          style={isAdmin ? { touchAction: 'none' } : undefined}
                        >
                          {isAdmin && <circle cx={cx} cy={cy} r="26" fill="transparent" />}
                          <circle
                            cx={cx}
                            cy={cy}
                            r={isDragging ? '16' : '14'}
                            fill="rgb(var(--hw-oled))"
                            stroke={
                              isDragging
                                ? 'rgb(var(--hw-trace-cyan))'
                                : 'rgb(var(--accent))'
                            }
                            strokeWidth="4"
                          />
                          <text
                            x={cx}
                            y={cy + 5}
                            textAnchor="middle"
                            fill="rgb(var(--text-primary))"
                            fontSize="16"
                            fontWeight="700"
                            fontFamily="monospace"
                          >
                            {idx + 1}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="font-mono text-[11px] tabular-nums text-muted">
                Points ({draftPoints.length}/4):{' '}
                <span className="text-secondary">
                  {draftPoints.length > 0
                    ? draftPoints
                        .map(([x, y]) => `[${x.toFixed(2)}, ${y.toFixed(2)}]`)
                        .join(' ')
                    : 'None'}
                </span>
              </div>

              {isAdmin && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDraftPoints((prev) => prev.slice(0, -1))}
                    disabled={draftPoints.length === 0}
                    className="inline-flex items-center gap-1 rounded-lg border border-line/20 bg-hw-keycap px-2.5 py-1.5 text-xs text-secondary transition hover:text-primary disabled:opacity-40"
                  >
                    <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Undo
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraftPoints([])}
                    className="inline-flex items-center gap-1 rounded-lg border border-line/20 bg-hw-keycap px-2.5 py-1.5 text-xs text-secondary transition hover:text-primary"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={handleZoneSave}
                    disabled={draftPoints.length !== 4 || isSavingConfig}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-fg transition hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    Save {LANE_LABELS[selectedLane]} Zone
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right Column — Cycle Timing & PCU Weights */}
          <form
            onSubmit={handleTimingSubmit}
            className="flex flex-col justify-between space-y-4 rounded-xl border border-line/15 bg-hw-oled/45 p-3.5 sm:p-4"
          >
            <div className="space-y-4">
              <div>
                <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-secondary">
                  Cycle Timing &amp; PCU Weights
                </h3>
                <p className="mt-0.5 text-xs text-muted">
                  Validated against Section 5 green-pool safety bounds before saving.
                </p>
              </div>

              {/* Timing Rules: exact V1 2-row layout (3 + 2) */}
              <div className="space-y-2.5">
                <div className="grid grid-cols-3 gap-2.5">
                  {TIMING_ROW_PRIMARY.map(({ key, label, min }) => (
                    <div key={key}>
                      <label
                        htmlFor={`timing-v2-${key}`}
                        className="mb-1 block truncate font-mono text-[10px] font-medium uppercase tracking-wider text-secondary"
                      >
                        {label}
                      </label>
                      <input
                        id={`timing-v2-${key}`}
                        type="number"
                        min={min}
                        step={1}
                        required
                        disabled={!isAdmin}
                        readOnly={!isAdmin}
                        value={timingForm[key]}
                        onChange={(e) => handleTimingFieldChange(key, e.target.value)}
                        className="field-input w-full rounded-lg border border-line/20 bg-hw-oled px-2.5 py-1.5 font-mono text-xs tabular-nums text-primary shadow-inner disabled:cursor-default disabled:opacity-70"
                      />
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {TIMING_ROW_BOUNDS.map(({ key, label, min }) => (
                    <div key={key}>
                      <label
                        htmlFor={`timing-v2-${key}`}
                        className="mb-1 block truncate font-mono text-[10px] font-medium uppercase tracking-wider text-secondary"
                      >
                        {label}
                      </label>
                      <input
                        id={`timing-v2-${key}`}
                        type="number"
                        min={min}
                        step={1}
                        required
                        disabled={!isAdmin}
                        readOnly={!isAdmin}
                        value={timingForm[key]}
                        onChange={(e) => handleTimingFieldChange(key, e.target.value)}
                        className="field-input w-full rounded-lg border border-line/20 bg-hw-oled px-2.5 py-1.5 font-mono text-xs tabular-nums text-primary shadow-inner disabled:cursor-default disabled:opacity-70"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Section 5 Live Green-Pool Validation Banner */}
              <div
                className={`rounded-lg border px-3 py-2 font-mono text-xs tabular-nums ${
                  poolPreview.isValid
                    ? 'border-signal-green/35 bg-signal-green/10 text-signal-green-text'
                    : 'border-signal-red/40 bg-signal-red/15 text-signal-red-text'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    {poolPreview.isValid ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                    Green Pool (G_total):{' '}
                    {Number.isFinite(poolPreview.greenPool)
                      ? `${poolPreview.greenPool}s`
                      : 'Invalid'}
                  </span>
                  <span className="text-[11px]">
                    Clearance:{' '}
                    {Number.isFinite(poolPreview.clearanceTotal)
                      ? `${poolPreview.clearanceTotal}s`
                      : '—'}
                  </span>
                </div>
                <p className="mt-1 text-[11px] opacity-90">
                  Allowed range: [
                  {Number.isFinite(poolPreview.minRequired)
                    ? poolPreview.minRequired
                    : '—'}
                  s,{' '}
                  {Number.isFinite(poolPreview.maxAllowed)
                    ? poolPreview.maxAllowed
                    : '—'}
                  s]
                  {!poolPreview.isValid && ' — adjust cycle or min/max green bounds'}
                </p>
              </div>

              {/* 5-Channel Vertical Segmented LED PCU Comparator */}
              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
                    PCU Weights
                  </h4>
                  <div
                    aria-hidden="true"
                    className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-muted"
                  >
                    <span className="inline-flex items-center gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-hw-trace-mint" />
                      Low
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-hw-trace-amber" />
                      Mid
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-signal-red" />
                      High
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                  {VEHICLE_LABELS.map((label) => {
                    const channel = pcuComparator[label];
                    const litClass = TIER_SEGMENT_CLASS[channel.tier] ?? 'hw-led-seg-low';
                    const isFocused = focusedChannel === label;

                    return (
                      <div key={label} className="flex min-w-0 flex-col items-center gap-1.5">
                        {/* Slim vertical segmented LED housing */}
                        <div
                          ref={(el) => {
                            meterRefs.current[label] = el;
                          }}
                          role={isAdmin ? 'slider' : undefined}
                          tabIndex={isAdmin ? 0 : undefined}
                          aria-label={
                            isAdmin
                              ? `${VEHICLE_DISPLAY[label].label} PCU weight meter`
                              : undefined
                          }
                          aria-valuemin={isAdmin ? 0 : undefined}
                          aria-valuemax={isAdmin ? pcuScaleMax : undefined}
                          aria-valuenow={isAdmin ? channel.value : undefined}
                          onKeyDown={
                            isAdmin ? (e) => handleMeterKeyDown(e, label) : undefined
                          }
                          onFocus={isAdmin ? () => setFocusedChannel(label) : undefined}
                          onBlur={
                            isAdmin
                              ? () =>
                                  setFocusedChannel((cur) => (cur === label ? null : cur))
                              : undefined
                          }
                          className={`hw-led-housing mx-auto flex w-[26px] flex-col-reverse gap-[3px] rounded-[6px] border p-[4px] transition ${
                            isAdmin
                              ? isFocused
                                ? 'border-accent/60'
                                : 'border-line/20 hover:border-line/35'
                              : 'cursor-default border-line/15'
                          }`}
                        >
                          {LED_SEGMENT_INDICES.map((seg) => {
                            const isLit = seg <= channel.litSegments;
                            return (
                              <span
                                key={seg}
                                onClick={
                                  isAdmin
                                    ? () => handleSegmentClick(label, seg)
                                    : undefined
                                }
                                className={`block h-[7px] w-full rounded-[2px] transition-all ${
                                  isLit ? litClass : 'hw-led-seg-off'
                                } ${
                                  isAdmin
                                    ? 'cursor-pointer hover:brightness-125'
                                    : 'cursor-default'
                                }`}
                              />
                            );
                          })}
                        </div>

                        {/* Line 1: compact vehicle label */}
                        <label
                          htmlFor={`pcu-v2-${label}`}
                          className="block w-full truncate text-center font-mono text-[10px] font-semibold uppercase tracking-wider text-secondary"
                        >
                          {VEHICLE_DISPLAY[label].short}
                        </label>

                        {/* Line 2: compact centered OLED numeric value */}
                        <input
                          id={`pcu-v2-${label}`}
                          type="number"
                          inputMode="decimal"
                          min={0}
                          step={0.1}
                          required
                          disabled={!isAdmin}
                          readOnly={!isAdmin}
                          value={timingForm.pcu_weights[label]}
                          onChange={(e) => handleWeightChange(label, e.target.value)}
                          className="field-input hw-no-spinner w-14 max-w-full rounded-md border border-line/20 bg-hw-oled px-1 py-1 text-center font-mono text-xs tabular-nums text-primary shadow-inner disabled:cursor-default disabled:opacity-70"
                        />
                      </div>
                    );
                  })}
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
      </div>
    </section>
  );
}
