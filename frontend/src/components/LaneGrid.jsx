import { useEffect, useState } from 'react';
import { Camera, CameraOff } from 'lucide-react';
import { api } from '../api/client';
import {
  LANE_LABELS,
  LANES,
  VEHICLE_DISPLAY,
  VEHICLE_LABELS,
} from '../constants/traffic';
import { sumVehicleCounts } from '../lib/signalTimeline';
import { useTrafficStore } from '../store/useTrafficStore';

function LaneCard({ lane, laneData, cameraStatus, rank, snapshotVersion, isOverridden }) {
  const [imgFailed, setImgFailed] = useState(false);

  // Reset image fallback state whenever a fresh cycle updates snapshotVersion
  useEffect(() => {
    setImgFailed(false);
  }, [snapshotVersion, lane]);

  const snapshotUrl = api.getSnapshotUrl(lane, snapshotVersion);
  const statusOk = cameraStatus !== 'error';
  const totalVehicles = sumVehicleCounts(laneData?.vehicle_counts);

  return (
    <article
      className={`overflow-hidden rounded-2xl border bg-card transition ${
        isOverridden
          ? 'border-signal-green/50 ring-1 ring-signal-green/35'
          : !statusOk
          ? 'border-signal-red/40'
          : 'border-line/15'
      }`}
    >
      {/* Card Header */}
      <div className="flex items-center justify-between gap-2 border-b border-line/15 bg-recessed px-4 py-2.5">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-primary">
            {LANE_LABELS[lane]} Approach
          </h3>
          {rank != null && (
            <span className="rounded bg-inset px-1.5 py-0.5 font-mono text-[11px] font-semibold text-accent">
              #{rank}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {laneData?.clamped && (
            <span className="rounded-full border border-signal-amber/35 bg-signal-amber/15 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-signal-amber-text">
              clamp:{laneData.clamped}
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
              cameraStatus === 'error'
                ? 'border-signal-red/40 bg-signal-red/15 text-signal-red-text'
                : cameraStatus === 'ok'
                ? 'border-signal-green/35 bg-signal-green/15 text-signal-green-text'
                : 'border-line/20 bg-inset text-muted'
            }`}
          >
            {cameraStatus === 'error' ? (
              <CameraOff className="h-3 w-3" aria-hidden="true" />
            ) : (
              <Camera className="h-3 w-3" aria-hidden="true" />
            )}
            {cameraStatus || 'idle'}
          </span>
        </div>
      </div>

      {/* Aspect-ratio locked snapshot container prevents CLS */}
      <div className="relative aspect-video w-full bg-inset">
        {!imgFailed ? (
          <img
            src={snapshotUrl}
            alt={`Annotated detection snapshot for ${LANE_LABELS[lane]} approach`}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 px-4 text-center text-muted">
            <CameraOff className="h-6 w-6 opacity-60" aria-hidden="true" />
            <p className="text-xs font-medium text-secondary">
              No snapshot available
            </p>
            <p className="text-[11px] text-muted">
              Run an ML cycle to capture annotated frames
            </p>
          </div>
        )}
      </div>

      {/* Telemetry Summary */}
      <div className="space-y-3 p-4">
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-lg border border-line/15 bg-recessed px-2.5 py-2">
            <span className="block text-[10px] uppercase tracking-wide text-muted">
              PCU Score
            </span>
            <span className="font-mono text-base font-bold tabular-nums text-primary">
              {laneData ? laneData.pcu_score.toFixed(1) : '—'}
            </span>
          </div>
          <div className="rounded-lg border border-line/15 bg-recessed px-2.5 py-2">
            <span className="block text-[10px] uppercase tracking-wide text-muted">
              Green / Phase
            </span>
            <span className="font-mono text-base font-bold tabular-nums text-signal-green-text">
              {laneData ? `${laneData.green_s}s` : '—'}
            </span>
            {laneData && (
              <span className="ml-1 font-mono text-[11px] tabular-nums text-muted">
                /{laneData.phase_total_s}s
              </span>
            )}
          </div>
          <div className="rounded-lg border border-line/15 bg-recessed px-2.5 py-2">
            <span className="block text-[10px] uppercase tracking-wide text-muted">
              Vehicles
            </span>
            <span className="font-mono text-base font-bold tabular-nums text-info">
              {laneData ? totalVehicles : '—'}
            </span>
          </div>
        </div>

        {/* 5-class breakdown */}
        <div className="grid grid-cols-5 gap-1.5 text-center">
          {VEHICLE_LABELS.map((label) => (
            <div
              key={label}
              className="rounded-md border border-line/15 bg-inset px-1.5 py-1.5"
            >
              <span className="block text-[10px] text-muted">
                {VEHICLE_DISPLAY[label].short}
              </span>
              <span className="font-mono text-xs font-semibold tabular-nums text-primary">
                {laneData ? laneData.vehicle_counts?.[label] ?? 0 : '—'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </article>
  );
}

export default function LaneGrid() {
  const cycle = useTrafficStore((s) => s.cycle);
  const activeOverride = useTrafficStore((s) => s.activeOverride);
  const snapshotVersion = useTrafficStore((s) => s.snapshotVersion);

  return (
    <section aria-label="4-Lane Camera Snapshots and Telemetry">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-primary">
          4-Lane Camera Snapshots &amp; Vehicle Telemetry
        </h2>
        {cycle?.cycle_id && (
          <span className="font-mono text-xs tabular-nums text-muted">
            Cycle: {cycle.cycle_id}
          </span>
        )}
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {LANES.map((lane) => {
          const rankIdx = cycle?.priority_order?.indexOf(lane);
          return (
            <LaneCard
              key={lane}
              lane={lane}
              laneData={cycle?.lanes?.[lane] ?? null}
              cameraStatus={cycle?.data_quality?.camera_status?.[lane] ?? null}
              rank={rankIdx != null && rankIdx >= 0 ? rankIdx + 1 : null}
              snapshotVersion={snapshotVersion}
              isOverridden={Boolean(activeOverride?.active && activeOverride.lane === lane)}
            />
          );
        })}
      </div>
    </section>
  );
}
