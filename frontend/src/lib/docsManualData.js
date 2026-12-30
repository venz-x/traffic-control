/**
 * Pure, verified ground-truth documentation data and independent Golden Cycle
 * math verifier for the /docs Technical Manual & System Documentation Page.
 *
 * Every table, column, JSON key, formula, REST route, and WebSocket event is
 * aligned verbatim with backend/ and ml/ source modules.
 */

import { DEFAULT_JUNCTION_ID, LANES, VEHICLE_LABELS } from '../constants/traffic';

/**
 * Modular chapter registry. Append future chapters (e.g. Deployment) here
 * without rewriting page scaffolding or navigation controls.
 */
export const DOCS_CHAPTERS = Object.freeze([
  Object.freeze({
    id: 'manual',
    number: '01',
    code: 'CH-01 // OPERATOR MANUAL',
    shortTitle: 'Operator Manual',
    title: 'Operator Manual',
    subtitle:
      'Plain-language operating guide for Visitors, Traffic Officers, and System Admins.',
  }),
  Object.freeze({
    id: 'data-flow',
    number: '02',
    code: 'CH-02 // DATA FLOW',
    shortTitle: 'Data Flow',
    title: 'Developer End-to-End Data Flow',
    subtitle:
      'One concrete 4-lane "Golden Cycle" traced step by step from MP4 frames to live signal lenses.',
  }),
  Object.freeze({
    id: 'database',
    number: '03',
    code: 'CH-03 // DATABASE SCHEMA',
    shortTitle: 'Database Schema',
    title: 'Database Schema & ER Diagram',
    subtitle:
      'Exact PostgreSQL tables, SQLAlchemy columns, constraints, JSONB contracts, and relationships.',
  }),
  Object.freeze({
    id: 'math',
    number: '04',
    code: 'CH-04 // TIMING MATH',
    shortTitle: 'Timing Math',
    title: 'The Math Behind GreenWave AI',
    subtitle:
      'Why each rule exists in plain language, paired with the exact Golden Cycle calculations.',
  }),
  Object.freeze({
    id: 'faq',
    number: '05',
    code: 'CH-05 // FAILURE PLAYBOOK',
    shortTitle: 'Safety & FAQ',
    title: 'Failure Modes, Safety Playbook & FAQ',
    subtitle:
      'Deterministic fallback policies when cameras, networks, or configs misbehave, plus common questions.',
  }),
  Object.freeze({
    id: 'api',
    number: '06',
    code: 'CH-06 // API & WEBSOCKET',
    shortTitle: 'API & WebSocket',
    title: 'API & WebSocket Contract Cheat Sheet',
    subtitle:
      'Complete REST endpoint matrix and /ws/cycles live event envelope reference.',
  }),
]);

export const OPERATOR_ROLES_MATRIX = Object.freeze([
  Object.freeze({
    role: 'Visitor',
    badge: 'PUBLIC',
    accessScope: 'Landing page (/) and Technical Manual (/docs) only',
    liveControl: 'Blocked — Dashboard button routes directly to /login',
    adminCalibration: 'None',
  }),
  Object.freeze({
    role: 'Officer',
    badge: 'JWT · OFFICER',
    accessScope: 'Full live Control Deck (/dashboard) in V1 or V2 layout',
    liveControl:
      'Trigger on-demand ML cycles, activate Emergency Override (with mandatory reason), and clear active overrides',
    adminCalibration: 'Read-only visibility into active junction config; edits locked',
  }),
  Object.freeze({
    role: 'Admin',
    badge: 'JWT · ADMIN',
    accessScope: 'Everything Officer can access plus full Junction Calibration Deck',
    liveControl:
      'Trigger ML cycles, activate/clear Emergency Override, and inspect Cycle History & Override Audit Log',
    adminCalibration:
      'Upload/clear 4-lane .mp4 clips, drag waiting-zone polygons, edit Cycle/Yellow/All-Red/Min-Max Green, and tune 5-channel PCU weights',
  }),
]);

export const OPERATOR_GUIDE_CARDS = Object.freeze([
  Object.freeze({
    step: '01',
    tag: 'ACCESS & LAYOUT',
    title: 'Sign In & Switch Between V1 and V2',
    body: 'Click Login or Dashboard from the rack navbar and authenticate with your assigned officer or admin account. Inside the dashboard header bar, use the V1 / V2 layout switch at any time — V1 offers a classic flat telemetry dashboard while V2 renders the matte hardware Control Deck. Your preference persists locally in your browser.',
  }),
  Object.freeze({
    step: '02',
    tag: 'LIVE TELEMETRY',
    title: 'Read the Live Control Deck',
    body: 'The center Intersection Visualizer shows all four approach signal pods (North, South, East, West) alongside the SCAN-MK4 radar scope whose directional blips track lane congestion and active green priority. Below it, the four lane camera cards display the latest annotated JPEG snapshots, per-class counts, PCU load, green allocation, and camera health status (OK vs. ERROR).',
  }),
  Object.freeze({
    step: '03',
    tag: 'CYCLE EXECUTION',
    title: 'On-Demand ML Cycles vs. Automatic Countdown',
    body: 'Once a cycle plan arrives, the dashboard ticks forward locally every second — cycling through Green, Yellow, and All-Red clearance in priority order without hammering the server. Click Run ML Cycle whenever you want the backend to re-sample the four lane clips through YOLO, recompute PCU timings, save a new CycleLog entry, and push the updated plan to every connected screen.',
  }),
  Object.freeze({
    step: '04',
    tag: 'EMERGENCY CONTROL',
    title: 'Activate & Release Emergency Override',
    body: 'To clear an emergency corridor (such as an ambulance or fire truck), select the target approach lane in Operator Controls, enter a mandatory plain-text reason, and activate Override. The chosen lane locks to Green, all other three lanes lock to Red, the automatic countdown pauses, and the override is immediately recorded with your username and start timestamp. Click Clear Override to stamp the end time and resume normal cycling.',
  }),
  Object.freeze({
    step: '05',
    tag: 'ADMIN CALIBRATION',
    title: 'Calibrate Clips, Polygons, Timings & PCU Weights',
    body: 'Admins unlock the Junction Calibration Deck at the bottom of the dashboard. Use CAM-SRC // LANE VIDEO FEEDS to upload or clear North, South, East, and West .mp4 files (up to 100 MB each, with automatic first-frame JPEG preview refresh). Drag the four normalized polygon corners directly over each lane snapshot to define the waiting queue box, adjust Cycle / Yellow / All-Red / Min-Max Green while watching the live Green Pool validity indicator, and tune the 5-channel PCU weights (Bicycle, Motorcycle, Car, Bus, Truck).',
  }),
  Object.freeze({
    step: '06',
    tag: 'GOVERNANCE & TRACEABILITY',
    title: 'Audit Past Cycles & Manual Overrides',
    body: 'Open the Cycle History and Override Audit Log tabs to inspect historical operations. Cycle History records every completed ML run with cycle timestamp, total duration, priority order, per-lane PCU/green breakdowns, and whether equal-split fallback mode was triggered. Override Audit Log lists every manual green hold with operator username, held lane, written reason, start time, and release time.',
  }),
]);

/**
 * Single verified "Golden Cycle" snapshot used verbatim across Chapter 2 and Chapter 4.
 * Verified directly against ml/timing.py (allocate_cycle) and ml/detector.py.
 */
const GOLDEN_TIMING_CONFIG = Object.freeze({
  pcu_weights: Object.freeze({
    bicycle: 0.2,
    motorcycle: 0.5,
    car: 1.0,
    bus: 3.0,
    truck: 3.5,
  }),
  cycle_seconds: 300,
  yellow_s: 4,
  all_red_s: 2,
  min_green_s: 15,
  max_green_s: 120,
});

const GOLDEN_NORTH_ZONE_NORMALIZED = Object.freeze([
  Object.freeze([0.5339, 0.4958]),
  Object.freeze([0.7137, 0.4837]),
  Object.freeze([0.9903, 0.7646]),
  Object.freeze([0.6198, 0.9801]),
]);

const GOLDEN_NORTH_ZONE_PIXELS_720P = Object.freeze([
  Object.freeze([683, 357]),
  Object.freeze([914, 348]),
  Object.freeze([1268, 551]),
  Object.freeze([793, 706]),
]);

const GOLDEN_ENGINE_INPUT = Object.freeze({
  junction_id: DEFAULT_JUNCTION_ID,
  cycle_id: '2026-12-30T10:15:00Z',
  avg_detection_confidence: 0.84,
  camera_status: Object.freeze({
    north: 'ok',
    south: 'ok',
    east: 'ok',
    west: 'ok',
  }),
  lane_counts: Object.freeze({
    north: Object.freeze({ bicycle: 5, car: 16, motorcycle: 8, bus: 2, truck: 1 }),
    south: Object.freeze({ bicycle: 0, car: 11, motorcycle: 6, bus: 1, truck: 1 }),
    east: Object.freeze({ bicycle: 0, car: 26, motorcycle: 14, bus: 5, truck: 4 }),
    west: Object.freeze({ bicycle: 0, car: 3, motorcycle: 2, bus: 0, truck: 0 }),
  }),
});

const GOLDEN_CYCLE_PAYLOAD = Object.freeze({
  junction_id: DEFAULT_JUNCTION_ID,
  cycle_id: '2026-12-30T10:15:00Z',
  cycle_seconds: 300,
  yellow_s: 4,
  all_red_s: 2,
  priority_order: Object.freeze(['east', 'north', 'south', 'west']),
  lanes: Object.freeze({
    north: Object.freeze({
      vehicle_counts: Object.freeze({ bicycle: 5, car: 16, motorcycle: 8, bus: 2, truck: 1 }),
      pcu_score: 30.5,
      green_s: 84,
      phase_total_s: 90,
      clamped: null,
    }),
    south: Object.freeze({
      vehicle_counts: Object.freeze({ bicycle: 0, car: 11, motorcycle: 6, bus: 1, truck: 1 }),
      pcu_score: 20.5,
      green_s: 57,
      phase_total_s: 63,
      clamped: null,
    }),
    east: Object.freeze({
      vehicle_counts: Object.freeze({ bicycle: 0, car: 26, motorcycle: 14, bus: 5, truck: 4 }),
      pcu_score: 62.0,
      green_s: 120,
      phase_total_s: 126,
      clamped: 'max',
    }),
    west: Object.freeze({
      vehicle_counts: Object.freeze({ bicycle: 0, car: 3, motorcycle: 2, bus: 0, truck: 0 }),
      pcu_score: 4.0,
      green_s: 15,
      phase_total_s: 21,
      clamped: 'min',
    }),
  }),
  data_quality: Object.freeze({
    avg_detection_confidence: 0.84,
    camera_status: Object.freeze({
      north: 'ok',
      south: 'ok',
      east: 'ok',
      west: 'ok',
    }),
    fallback_mode: false,
  }),
});

const GOLDEN_WS_ENVELOPE = Object.freeze({
  type: 'cycle_updated',
  data: GOLDEN_CYCLE_PAYLOAD,
});

export const GOLDEN_CYCLE = Object.freeze({
  timingConfig: GOLDEN_TIMING_CONFIG,
  sampling: Object.freeze({
    sample_fps: 2.0,
    window_seconds: 5.0,
    frames_per_lane: 10,
    frame_resolution: Object.freeze({ width: 1280, height: 720 }),
    confidence_threshold: 0.35,
    coco_vehicle_ids: Object.freeze([1, 2, 3, 5, 7]),
    weights_file: 'ml/weights/yolo26n.pt',
  }),
  northZoneNormalized: GOLDEN_NORTH_ZONE_NORMALIZED,
  northZonePixels720p: GOLDEN_NORTH_ZONE_PIXELS_720P,
  sampleDetections: Object.freeze([
    Object.freeze({
      class_id: 2,
      label: 'car',
      conf: 0.89,
      bbox: Object.freeze([810.0, 410.0, 960.0, 560.0]),
      bottom_center: Object.freeze([885.0, 560.0]),
      bottom_center_normalized: Object.freeze([0.6914, 0.7778]),
      in_zone: true,
      annotation_caption: 'car 0.89',
    }),
    Object.freeze({
      class_id: 5,
      label: 'bus',
      conf: 0.84,
      bbox: Object.freeze([210.0, 320.0, 390.0, 490.0]),
      bottom_center: Object.freeze([300.0, 490.0]),
      bottom_center_normalized: Object.freeze([0.2344, 0.6806]),
      in_zone: false,
      annotation_caption: 'bus 0.84 (out)',
    }),
  ]),
  engineInput: GOLDEN_ENGINE_INPUT,
  cyclePayload: GOLDEN_CYCLE_PAYLOAD,
  wsEnvelope: GOLDEN_WS_ENVELOPE,
  handoffSteps: Object.freeze([
    Object.freeze({
      step: '01',
      code: 'STAGE-01 // ML INGESTION',
      title: 'Video Sampling & Lane Config',
      sourceModule: 'ml/pipeline.py · ml/config_loader.py',
      inputSummary:
        '4 canonical clips (ml/clips/{north,south,east,west}.mp4) + active JunctionConfig from PostgreSQL (falling back to ml/config/zones.json & timing_config.json).',
      whatHappens:
        'TrafficPipeline resolves each approach file, validates sample_fps (2.0 FPS) and window_seconds (5.0 s -> 10 sampled frames per lane), and pairs every clip with its normalized [0.0-1.0] 4-point waiting-zone polygon and active timing/PCU rules.',
      outputLabel: 'Resolved North Lane Sampling Bundle',
      outputJson: JSON.stringify(
        {
          junction_id: DEFAULT_JUNCTION_ID,
          lane_sources: {
            north: 'ml/clips/north.mp4',
            south: 'ml/clips/south.mp4',
            east: 'ml/clips/east.mp4',
            west: 'ml/clips/west.mp4',
          },
          sampling: { sample_fps: 2.0, window_seconds: 5.0, conf: 0.35 },
          north_zone_normalized: GOLDEN_NORTH_ZONE_NORMALIZED,
          timing_config: GOLDEN_TIMING_CONFIG,
        },
        null,
        2
      ),
    }),
    Object.freeze({
      step: '02',
      code: 'STAGE-02 // VISION FILTER',
      title: 'YOLO Detection & Point-in-Polygon Filtering',
      sourceModule: 'ml/detector.py (VehicleDetector.count_frame)',
      inputSummary:
        'Decoded 1280x720 BGR video frame + north normalized polygon scaled via scale_polygon() to [[683,357], [914,348], [1268,551], [793,706]].',
      whatHappens:
        'Preloaded yolo26n.pt runs once per sampled frame restricted to COCO vehicle classes [1, 2, 3, 5, 7] at conf >= 0.35. For each detection, filter_detections_in_zone() computes the ground-contact anchor bottom_center = ((x1 + x2) / 2, y2) and runs cv2.pointPolygonTest(polygon, bottom_center, False) >= 0. Vehicles inside the waiting box are counted; opposite-lane vehicles are preserved as out_of_zone_detections and labeled "(out)" on the saved ml/snapshots/{lane}.jpg debug image.',
      outputLabel: 'Sample Frame Filter Output (North, 1280x720)',
      outputJson: JSON.stringify(
        {
          scaled_polygon_px: GOLDEN_NORTH_ZONE_PIXELS_720P,
          in_zone_detections: [
            {
              class_id: 2,
              label: 'car',
              conf: 0.89,
              bbox: [810.0, 410.0, 960.0, 560.0],
              bottom_center: [885.0, 560.0],
              normalized_anchor: [0.6914, 0.7778],
              in_zone: true,
            },
          ],
          out_of_zone_detections: [
            {
              class_id: 5,
              label: 'bus',
              conf: 0.84,
              bbox: [210.0, 320.0, 390.0, 490.0],
              bottom_center: [300.0, 490.0],
              normalized_anchor: [0.2344, 0.6806],
              in_zone: false,
              caption: 'bus 0.84 (out)',
            },
          ],
        },
        null,
        2
      ),
    }),
    Object.freeze({
      step: '03',
      code: 'STAGE-03 // WINDOW AGGREGATION',
      title: 'Window Aggregation -> Timing Engine Input',
      sourceModule: 'ml/detector.py (count_video_window) -> ml/timing.py',
      inputSummary:
        'Per-frame in-zone class counts across the 5-second sampling window (10 frames per lane) plus frame confidences and camera read health.',
      whatHappens:
        'count_video_window() averages each class count across sampled frames with int(round(count_sums[label] / frames_sampled)), writes the highest-density annotated frame to ml/snapshots/{lane}.jpg, and hands TrafficPipeline a clean 4-lane dictionary (lane_counts, camera_status, avg_detection_confidence) for allocate_cycle().',
      outputLabel: 'Exact Arguments Passed to allocate_cycle()',
      outputJson: JSON.stringify(GOLDEN_ENGINE_INPUT, null, 2),
    }),
    Object.freeze({
      step: '04',
      code: 'STAGE-04 // TIMING ENGINE',
      title: 'PCU & Timing Engine -> Cycle Plan Output',
      sourceModule: 'ml/timing.py (calculate_pcu · allocate_cycle)',
      inputSummary:
        'lane_counts (East 62.0 PCU, North 30.5, South 20.5, West 4.0) + default timing_config (300 s cycle, 4 s yellow, 2 s all-red, 15-120 s green bounds).',
      whatHappens:
        'The pure-Python allocator computes clearance_total = 24 s and green_pool = 276 s, checks 60 <= 276 <= 480, runs iterative proportional clamping (locking East at 120 s "max" and West at 15 s "min"), splits the remaining 141 s across North (84 s) and South (57 s), reconciles integer rounding, computes phase_total_s = green_s + 6, and emits the canonical Section 6 JSON contract.',
      outputLabel: 'Section 6 CycleDecisionPayload Output',
      outputJson: JSON.stringify(GOLDEN_CYCLE_PAYLOAD, null, 2),
    }),
    Object.freeze({
      step: '05',
      code: 'STAGE-05 // API & POSTGRES',
      title: 'FastAPI Validation & PostgreSQL Persistence',
      sourceModule: 'backend/app/routers/cycles.py · services/traffic_service.py',
      inputSummary:
        'Authenticated POST /api/cycle/run request + raw dictionary returned from asyncio.to_thread(pipeline.run_cycle) under app.state.cycle_lock.',
      whatHappens:
        'run_and_persist_cycle() inserts a single CycleLog row into PostgreSQL via async SQLAlchemy (SessionLocal), storing the full 4-lane telemetry snapshot inside payload_json (JSONB) alongside indexed junction_id, cycle_id, cycle_seconds, and fallback_mode columns. The router validates the response through Pydantic CycleDecisionPayload.model_validate() and broadcasts it via ConnectionManager.broadcast_json().',
      outputLabel: 'Persisted cycle_logs Row Summary',
      outputJson: JSON.stringify(
        {
          table: 'cycle_logs',
          row: {
            id: 42,
            junction_id: GOLDEN_CYCLE_PAYLOAD.junction_id,
            cycle_id: GOLDEN_CYCLE_PAYLOAD.cycle_id,
            cycle_seconds: GOLDEN_CYCLE_PAYLOAD.cycle_seconds,
            fallback_mode: GOLDEN_CYCLE_PAYLOAD.data_quality.fallback_mode,
            payload_json: '<Full Section 6 CycleDecisionPayload JSONB (all 4 lanes)>',
            created_at: '2026-12-30T10:15:02.418Z',
          },
          ws_broadcast: 'ws_manager.broadcast_json("cycle_updated", validated.model_dump())',
        },
        null,
        2
      ),
    }),
    Object.freeze({
      step: '06',
      code: 'STAGE-06 // LIVE CONTROL DECK',
      title: 'WebSocket Broadcast -> Zustand -> UI Timeline',
      sourceModule: 'backend/app/ws.py -> useTrafficStore.js -> signalTimeline.js',
      inputSummary:
        'JSON envelope pushed over WS /ws/cycles to all connected authenticated dashboard clients.',
      whatHappens:
        'useTrafficStore.connectWs() parses { type: "cycle_updated", data }, writes cycle = msg.data, cycleReceivedAt = Date.now(), and bumps snapshotVersion to cache-bust /api/snapshots/{lane}?t=.... Dashboard components then run a lightweight 1-second local interval calling computeSignalState(cycle, activeOverride, elapsedSeconds) to animate green/yellow/all-red lenses, SCAN-MK4 radar blips, and countdown progress bars with zero per-second server polling.',
      outputLabel: 'Exact /ws/cycles Push Envelope & Local Tick State (t = 10 s)',
      outputJson: JSON.stringify(
        {
          ws_envelope: {
            type: GOLDEN_WS_ENVELOPE.type,
            data: {
              junction_id: GOLDEN_CYCLE_PAYLOAD.junction_id,
              cycle_id: GOLDEN_CYCLE_PAYLOAD.cycle_id,
              cycle_seconds: GOLDEN_CYCLE_PAYLOAD.cycle_seconds,
              priority_order: GOLDEN_CYCLE_PAYLOAD.priority_order,
              lanes: {
                east: { pcu_score: 62.0, green_s: 120, phase_total_s: 126, clamped: 'max' },
                north: { pcu_score: 30.5, green_s: 84, phase_total_s: 90, clamped: null },
                south: { pcu_score: 20.5, green_s: 57, phase_total_s: 63, clamped: null },
                west: { pcu_score: 4.0, green_s: 15, phase_total_s: 21, clamped: 'min' },
              },
            },
          },
          local_tick_preview_at_10s: {
            mode: 'auto',
            activeLane: 'east',
            phase: 'green',
            phaseRemaining: 110,
            lanePhaseRemaining: 116,
            laneStates: { east: 'green', north: 'red', south: 'red', west: 'red' },
          },
        },
        null,
        2
      ),
    }),
  ]),
});

/**
 * Python-compatible round-half-to-even (banker's rounding) to mirror ml/timing.py int(round(x)).
 */
function roundHalfToEven(value) {
  const floorVal = Math.floor(value);
  const diff = value - floorVal;
  if (Math.abs(diff - 0.5) < 1e-12) {
    return floorVal % 2 === 0 ? floorVal : floorVal + 1;
  }
  return Math.round(value);
}

function roundToTwo(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Independently recompute and verify every mathematical invariant of a Golden Cycle
 * against the exact rules in ml/timing.py so Chapter 2 and Chapter 4 cannot drift.
 */
export function verifyGoldenCycleMath(goldenCycle = GOLDEN_CYCLE) {
  const errors = [];
  const timing = goldenCycle?.timingConfig;
  const input = goldenCycle?.engineInput;
  const expected = goldenCycle?.cyclePayload;

  if (!timing || !input || !expected) {
    return { ok: false, errors: ['Missing timingConfig, engineInput, or cyclePayload'] };
  }

  const { cycle_seconds, yellow_s, all_red_s, min_green_s, max_green_s, pcu_weights } =
    timing;

  const clearancePerLane = yellow_s + all_red_s;
  const clearanceTotal = LANES.length * clearancePerLane;
  const greenPool = cycle_seconds - clearanceTotal;
  const minRequired = LANES.length * min_green_s;
  const maxAllowed = LANES.length * max_green_s;
  const boundsValid = greenPool >= minRequired && greenPool <= maxAllowed;

  if (!boundsValid) {
    errors.push(
      `Green pool ${greenPool} outside bounds [${minRequired}, ${maxAllowed}]`
    );
  }

  // 1. Recompute PCU scores
  const pcuScores = {};
  for (const lane of LANES) {
    const counts = input.lane_counts[lane];
    let sum = 0;
    for (const label of VEHICLE_LABELS) {
      sum += (Number(counts[label]) || 0) * (Number(pcu_weights[label]) || 0);
    }
    pcuScores[lane] = roundToTwo(sum);
  }

  const totalPcu = roundToTwo(
    LANES.reduce((acc, lane) => acc + pcuScores[lane], 0)
  );

  // 2. Priority order (descending PCU, tie-break canonical LANES order)
  const priorityOrder = [...LANES].sort((a, b) => {
    if (pcuScores[b] !== pcuScores[a]) {
      return pcuScores[b] - pcuScores[a];
    }
    return LANES.indexOf(a) - LANES.indexOf(b);
  });

  // 3. Iterative proportional clamping + redistribution (exact ml/timing.py logic)
  const fallbackMode = LANES.some(
    (lane) => input.camera_status?.[lane] === 'error'
  );

  const passes = [];
  let greens = {};
  let clamped = { north: null, south: null, east: null, west: null };

  if (fallbackMode || totalPcu === 0) {
    const base = Math.floor(greenPool / LANES.length);
    const rem = greenPool % LANES.length;
    priorityOrder.forEach((lane, idx) => {
      greens[lane] = base + (idx < rem ? 1 : 0);
    });
  } else {
    let unlocked = [...LANES];
    const locked = {};
    let remainingGreen = greenPool;
    let rawUnlocked = {};
    let passIndex = 0;

    while (unlocked.length > 0) {
      passIndex += 1;
      const unlockedPcu = unlocked.reduce((acc, lane) => acc + pcuScores[lane], 0);
      if (unlockedPcu === 0) {
        const equalShare = remainingGreen / unlocked.length;
        rawUnlocked = Object.fromEntries(unlocked.map((lane) => [lane, equalShare]));
        passes.push({
          pass: passIndex,
          remainingGreen,
          unlockedPcu,
          raw: { ...rawUnlocked },
          lockedThisPass: [],
        });
        break;
      }

      rawUnlocked = Object.fromEntries(
        unlocked.map((lane) => [
          lane,
          remainingGreen * (pcuScores[lane] / unlockedPcu),
        ])
      );

      const below = unlocked.filter((lane) => rawUnlocked[lane] < min_green_s);
      const above = unlocked.filter((lane) => rawUnlocked[lane] > max_green_s);

      if (below.length === 0 && above.length === 0) {
        passes.push({
          pass: passIndex,
          remainingGreen,
          unlockedPcu: roundToTwo(unlockedPcu),
          raw: Object.fromEntries(
            Object.entries(rawUnlocked).map(([k, v]) => [k, roundToTwo(v)])
          ),
          lockedThisPass: [],
        });
        break;
      }

      let lockAbove;
      if (below.length > 0 && above.length > 0) {
        const totalExcess = above.reduce(
          (acc, lane) => acc + (rawUnlocked[lane] - max_green_s),
          0
        );
        const totalDeficit = below.reduce(
          (acc, lane) => acc + (min_green_s - rawUnlocked[lane]),
          0
        );
        lockAbove = totalExcess >= totalDeficit;
      } else {
        lockAbove = above.length > 0;
      }

      const lockedThisPass = [];
      if (lockAbove) {
        for (const lane of above) {
          locked[lane] = max_green_s;
          clamped[lane] = 'max';
          remainingGreen -= max_green_s;
          lockedThisPass.push({ lane, bound: 'max', value: max_green_s });
        }
      } else {
        for (const lane of below) {
          locked[lane] = min_green_s;
          clamped[lane] = 'min';
          remainingGreen -= min_green_s;
          lockedThisPass.push({ lane, bound: 'min', value: min_green_s });
        }
      }

      passes.push({
        pass: passIndex,
        remainingGreen: remainingGreen + lockedThisPass.reduce((s, item) => s + item.value, 0),
        unlockedPcu: roundToTwo(unlockedPcu),
        raw: Object.fromEntries(
          Object.entries(rawUnlocked).map(([k, v]) => [k, roundToTwo(v)])
        ),
        lockedThisPass,
      });

      unlocked = unlocked.filter((lane) => !(lane in locked));
    }

    if (unlocked.length === 0) {
      rawUnlocked = {};
    }

    // Reconcile rounding
    greens = { ...locked };
    for (const [lane, value] of Object.entries(rawUnlocked)) {
      greens[lane] = roundHalfToEven(value);
    }

    let remainder =
      greenPool - LANES.reduce((acc, lane) => acc + (greens[lane] || 0), 0);
    const unlockedCandidates = priorityOrder.filter((lane) => !(lane in locked));
    let candidates =
      unlockedCandidates.length > 0 ? unlockedCandidates : [...priorityOrder];

    while (remainder !== 0) {
      const step = remainder > 0 ? 1 : -1;
      let progressed = false;
      for (const lane of candidates) {
        if (remainder === 0) break;
        const proposed = greens[lane] + step;
        if (proposed >= min_green_s && proposed <= max_green_s) {
          greens[lane] = proposed;
          remainder -= step;
          progressed = true;
        }
      }
      if (!progressed) {
        if (candidates === unlockedCandidates) {
          candidates = [...priorityOrder];
          continue;
        }
        errors.push('Unable to reconcile rounding remainder within bounds');
        break;
      }
    }
  }

  const phaseTotals = Object.fromEntries(
    LANES.map((lane) => [lane, greens[lane] + clearancePerLane])
  );
  const totalGreenSum = LANES.reduce((acc, lane) => acc + greens[lane], 0);
  const totalPhaseSum = LANES.reduce((acc, lane) => acc + phaseTotals[lane], 0);

  // 4. Cross-check computed values against expected GOLDEN_CYCLE.cyclePayload
  if (totalGreenSum !== greenPool) {
    errors.push(`Sum of greens (${totalGreenSum}) !== greenPool (${greenPool})`);
  }
  if (totalPhaseSum !== cycle_seconds) {
    errors.push(`Sum of phase totals (${totalPhaseSum}) !== cycle_seconds (${cycle_seconds})`);
  }
  if (expected.cycle_seconds !== cycle_seconds) {
    errors.push(`Expected cycle_seconds ${expected.cycle_seconds} !== ${cycle_seconds}`);
  }
  if (expected.yellow_s !== yellow_s || expected.all_red_s !== all_red_s) {
    errors.push('Expected yellow_s/all_red_s mismatch timingConfig');
  }
  if (JSON.stringify(expected.priority_order) !== JSON.stringify(priorityOrder)) {
    errors.push(
      `Expected priority_order ${JSON.stringify(expected.priority_order)} !== ${JSON.stringify(priorityOrder)}`
    );
  }
  if (expected.data_quality?.fallback_mode !== fallbackMode) {
    errors.push('Expected fallback_mode mismatch');
  }

  for (const lane of LANES) {
    const laneExpected = expected.lanes?.[lane];
    if (!laneExpected) {
      errors.push(`Missing expected lane payload for ${lane}`);
      continue;
    }
    if (laneExpected.pcu_score !== pcuScores[lane]) {
      errors.push(`${lane} pcu_score ${laneExpected.pcu_score} !== ${pcuScores[lane]}`);
    }
    if (laneExpected.green_s !== greens[lane]) {
      errors.push(`${lane} green_s ${laneExpected.green_s} !== ${greens[lane]}`);
    }
    if (laneExpected.phase_total_s !== phaseTotals[lane]) {
      errors.push(
        `${lane} phase_total_s ${laneExpected.phase_total_s} !== ${phaseTotals[lane]}`
      );
    }
    if (laneExpected.clamped !== clamped[lane]) {
      errors.push(`${lane} clamped ${laneExpected.clamped} !== ${clamped[lane]}`);
    }
  }

  const clampedCount = LANES.filter((lane) => clamped[lane] !== null).length;

  return {
    ok: errors.length === 0,
    errors,
    pcuScores,
    totalPcu,
    clearancePerLane,
    clearanceTotal,
    greenPool,
    minRequired,
    maxAllowed,
    boundsValid,
    priorityOrder,
    passes,
    greens,
    clamped,
    clampedCount,
    phaseTotals,
    totalGreenSum,
    totalPhaseSum,
  };
}

/**
 * Exact PostgreSQL schema from backend/app/models.py &
 * backend/alembic/versions/62e773b4c0df_initial_schema.py.
 */
export const ER_TABLES = Object.freeze([
  Object.freeze({
    name: 'users',
    tag: 'TBL-01',
    purpose:
      'Stores authenticated officer and admin accounts with Argon2 password hashes and a SQL role check constraint.',
    columns: Object.freeze([
      Object.freeze({ name: 'id', type: 'INTEGER', badges: Object.freeze(['PK']) }),
      Object.freeze({ name: 'username', type: 'VARCHAR(64)', badges: Object.freeze(['UQ', 'IDX']) }),
      Object.freeze({ name: 'password_hash', type: 'VARCHAR(255)', badges: Object.freeze(['NN']) }),
      Object.freeze({ name: 'role', type: 'VARCHAR(16)', badges: Object.freeze(['CHK']) }),
      Object.freeze({ name: 'created_at', type: 'TIMESTAMPTZ', badges: Object.freeze(['NN']) }),
    ]),
    constraints: Object.freeze(["ck_users_role: role IN ('officer', 'admin')"]),
  }),
  Object.freeze({
    name: 'override_logs',
    tag: 'TBL-02',
    purpose:
      'Append-only manual police override audit trail linking every green hold to an operator, reason, and start/end window.',
    columns: Object.freeze([
      Object.freeze({ name: 'id', type: 'INTEGER', badges: Object.freeze(['PK']) }),
      Object.freeze({ name: 'junction_id', type: 'VARCHAR(32)', badges: Object.freeze(['IDX']) }),
      Object.freeze({ name: 'user_id', type: 'INTEGER', badges: Object.freeze(['FK', 'IDX']) }),
      Object.freeze({ name: 'lane', type: 'VARCHAR(16)', badges: Object.freeze(['CHK']) }),
      Object.freeze({ name: 'reason', type: 'TEXT', badges: Object.freeze(['NN']) }),
      Object.freeze({ name: 'active', type: 'BOOLEAN', badges: Object.freeze(['IDX']) }),
      Object.freeze({ name: 'started_at', type: 'TIMESTAMPTZ', badges: Object.freeze(['NN']) }),
      Object.freeze({ name: 'ended_at', type: 'TIMESTAMPTZ', badges: Object.freeze(['NULL']) }),
    ]),
    constraints: Object.freeze([
      "FK user_id -> users.id (ON DELETE RESTRICT)",
      "ck_override_logs_lane: lane IN ('north','south','east','west')",
      'ix_override_logs_junction_active (junction_id, active)',
    ]),
  }),
  Object.freeze({
    name: 'junction_configs',
    tag: 'TBL-03',
    purpose:
      'Holds the active normalized waiting-zone polygons and timing/PCU rules per junction without storing raw video or image blobs.',
    columns: Object.freeze([
      Object.freeze({ name: 'id', type: 'INTEGER', badges: Object.freeze(['PK']) }),
      Object.freeze({ name: 'junction_id', type: 'VARCHAR(32)', badges: Object.freeze(['UQ', 'IDX']) }),
      Object.freeze({ name: 'zones_json', type: 'JSONB', badges: Object.freeze(['JSONB']) }),
      Object.freeze({ name: 'timing_config_json', type: 'JSONB', badges: Object.freeze(['JSONB']) }),
      Object.freeze({ name: 'updated_at', type: 'TIMESTAMPTZ', badges: Object.freeze(['NN']) }),
    ]),
    constraints: Object.freeze(['ix_junction_configs_junction_id (UNIQUE)']),
  }),
  Object.freeze({
    name: 'cycle_logs',
    tag: 'TBL-04',
    purpose:
      'Immutable history of completed ML cycles storing the full Section 6 4-lane decision contract in JSONB for replay and audit.',
    columns: Object.freeze([
      Object.freeze({ name: 'id', type: 'INTEGER', badges: Object.freeze(['PK']) }),
      Object.freeze({ name: 'junction_id', type: 'VARCHAR(32)', badges: Object.freeze(['IDX']) }),
      Object.freeze({ name: 'cycle_id', type: 'VARCHAR(64)', badges: Object.freeze(['IDX']) }),
      Object.freeze({ name: 'cycle_seconds', type: 'INTEGER', badges: Object.freeze(['NN']) }),
      Object.freeze({ name: 'payload_json', type: 'JSONB', badges: Object.freeze(['JSONB']) }),
      Object.freeze({ name: 'fallback_mode', type: 'BOOLEAN', badges: Object.freeze(['NN']) }),
      Object.freeze({ name: 'created_at', type: 'TIMESTAMPTZ', badges: Object.freeze(['IDX']) }),
    ]),
    constraints: Object.freeze([
      'ix_cycle_logs_junction_created (junction_id, created_at)',
    ]),
  }),
]);

export const ER_RELATIONS = Object.freeze([
  Object.freeze({
    id: 'users-to-overrides',
    fromTable: 'users',
    fromColumn: 'id',
    toTable: 'override_logs',
    toColumn: 'user_id',
    cardinalityFrom: '1',
    cardinalityTo: 'N',
    kind: 'fk',
    label: 'FK · ON DELETE RESTRICT',
  }),
  Object.freeze({
    id: 'config-to-cycles',
    fromTable: 'junction_configs',
    fromColumn: 'junction_id',
    toTable: 'cycle_logs',
    toColumn: 'junction_id',
    cardinalityFrom: '1',
    cardinalityTo: 'N',
    kind: 'logical',
    label: 'Logical junction_id',
  }),
  Object.freeze({
    id: 'config-to-overrides',
    fromTable: 'junction_configs',
    fromColumn: 'junction_id',
    toTable: 'override_logs',
    toColumn: 'junction_id',
    cardinalityFrom: '1',
    cardinalityTo: 'N',
    kind: 'logical',
    label: 'Logical junction_id',
  }),
]);

export const FAILURE_PLAYBOOK = Object.freeze([
  Object.freeze({
    scenario: 'Camera feed missing, unreadable, or corrupt',
    detection: 'OpenCV raises FileNotFoundError / RuntimeError in ml/pipeline.py',
    behavior:
      'That lane is marked camera_status[lane] = "error" with zero counts and data_quality.fallback_mode = true. allocate_cycle() switches all 4 lanes to equal green splits (G_total / 4 = 69 s each on a 300 s cycle) and displays a Fallback warning banner on the dashboard.',
  }),
  Object.freeze({
    scenario: 'Zero vehicles in all 4 lanes (total_pcu = 0)',
    detection: 'sum(pcu_scores.values()) == 0 in ml/timing.py',
    behavior:
      'A deterministic zero-division guard bypasses proportional scaling and splits G_total equally across all 4 approaches (69 s each for 300 s) while keeping fallback_mode = false because all cameras are healthy.',
  }),
  Object.freeze({
    scenario: 'Mid-cycle Emergency Override activated',
    detection: 'POST /api/override with lane + non-blank reason',
    behavior:
      'Any prior active override row for the junction is closed (active = false, ended_at = now), a new active override row is inserted and broadcast over /ws/cycles, and computeSignalState() immediately locks the chosen lane to Green and all other lanes to Red while pausing the automatic countdown.',
  }),
  Object.freeze({
    scenario: 'WebSocket connection drops mid-shift',
    detection: 'socket.onclose in useTrafficStore.js',
    behavior:
      'wsStatus shifts to "reconnecting" and retries with exponential backoff (1 s -> 2 s -> 4 s -> ... capped at 15 s). Meanwhile, the local 1-second timer keeps advancing the last received cycle smoothly, and reconnection immediately hydrates fresh state via the server initial_state event.',
  }),
  Object.freeze({
    scenario: 'Invalid admin timing configuration submitted',
    detection: 'TimingConfigUpdateRequest validator & live UI Green Pool check',
    behavior:
      'If 4 * min_green_s <= G_total <= 4 * max_green_s fails, or any weight/integer is negative or malformed, the Admin form disables Save and the backend independently rejects the request with HTTP 422 before writing to PostgreSQL.',
  }),
]);

export const FAQ_ITEMS = Object.freeze([
  Object.freeze({
    id: 'local-tick-vs-polling',
    question: 'Why does the dashboard tick locally every second instead of polling the server every second?',
    answer:
      'The backend sends the complete deterministic 300-second cycle plan once over WebSocket (/ws/cycles) whenever a cycle runs or a client connects. Zustand stores cycle + cycleReceivedAt, and computeSignalState() computes the active lane, phase (green, yellow, or all_red), and remaining countdown purely from elapsed time. This keeps network traffic minimal and guarantees smooth 1-second updates even during brief network blips.',
  }),
  Object.freeze({
    id: 'camera-offline-fallback',
    question: 'What happens if one of the four intersection cameras goes offline or its MP4 clip is deleted?',
    answer:
      'TrafficPipeline catches the unreadable source on that lane, marks camera_status[lane] = "error", sets data_quality.fallback_mode = true, and instructs ml/timing.py to ignore partial counts and split the Green Pool equally across all four approaches (69 s each on a 300 s cycle). One broken camera can never starve the remaining approaches or crash the cycle endpoint.',
  }),
  Object.freeze({
    id: 'officer-vs-admin',
    question: 'What is the exact boundary between Officer and Admin permissions?',
    answer:
      'Both roles sign in with Argon2-verified credentials and receive a Bearer JWT. Officers can view the live Control Deck, trigger on-demand ML cycles (POST /api/cycle/run), and activate or release Emergency Overrides (POST/DELETE /api/override). Only Admins pass the backend require_admin guard needed to edit waiting-zone polygons, update timing/PCU rules, or upload and clear lane MP4 clips.',
  }),
  Object.freeze({
    id: 'waiting-zone-polygons',
    question: 'How does the system ignore opposite-lane or cross-street traffic visible in the same camera frame?',
    answer:
      'Each approach has a calibrated normalized [0.0-1.0] polygon covering only the incoming waiting queue box. After YOLO detects vehicles, ml/detector.py computes each bounding box bottom-center anchor ((x1 + x2) / 2, y2) — where the tires touch the asphalt — and checks cv2.pointPolygonTest >= 0. Vehicles outside the polygon are skipped from PCU math and drawn in muted gray with "(out)" on the debug snapshot.',
  }),
  Object.freeze({
    id: 'empty-intersection',
    question: 'Does an empty intersection (0 vehicles in every lane) cause a divide-by-zero error?',
    answer:
      'No. ml/timing.py explicitly checks total_pcu == 0 before dividing by total_pcu. When all four approaches are empty, the allocator divides G_total equally across all four lanes (69 s green each under the default 300 s cycle) with fallback_mode = false.',
  }),
  Object.freeze({
    id: 'pcu-vs-raw-counts',
    question: 'Why use Passenger Car Units (PCU) instead of raw vehicle counts?',
    answer:
      'Raw counts treat a bicycle and a heavy truck identically even though a truck or bus occupies far more road length and accelerates much slower across a stop line. Weighting each class (bicycle 0.2, motorcycle 0.5, car 1.0, bus 3.0, truck 3.5) reflects true queue discharge time so heavy transit and freight corridors clear cleanly without starving mixed lanes.',
  }),
  Object.freeze({
    id: 'safety-clamps-clearance',
    question: 'Can the AI ever assign a dangerous 2-second green or skip Yellow and All-Red clearance?',
    answer:
      'Never. Clearance time (4 * (yellow_s + all_red_s)) is reserved upfront before a single second of green is distributed, and computeSignalState() always steps Green -> Yellow -> All-Red for every phase. Furthermore, every lane green duration is locked inside [min_green_s, max_green_s] (default 15 s to 120 s), and both the Admin API and ml/timing.py reject any config where 4 * min_green_s <= G_total <= 4 * max_green_s fails.',
  }),
  Object.freeze({
    id: 'postgres-plus-ws',
    question: 'Why use PostgreSQL alongside WebSockets instead of keeping state only in memory?',
    answer:
      'WebSockets deliver sub-second live synchronization across connected Control Decks, while PostgreSQL provides durable governance: Argon2 user accounts, persistent junction calibration configs, immutable cycle_logs history (with full Section 6 JSONB payloads), and tamper-evident override_logs auditing who held which lane, why, and for how long.',
  }),
  Object.freeze({
    id: 'atomic-clip-uploads',
    question: 'How does uploading a new lane MP4 clip avoid corrupting an in-progress ML cycle?',
    answer:
      'POST /api/config/clips/{lane} streams the upload into a temporary file (enforcing the .mp4 extension and 100 MB cap), validates that OpenCV can decode at least one frame, encodes a temporary JPEG preview, and only then acquires app.state.cycle_lock to atomically swap both <lane>.mp4 and <lane>.jpg via os.replace().',
  }),
]);

/**
 * All 18 real FastAPI REST routes verified across backend/app/routers/.
 */
export const API_ENDPOINTS = Object.freeze([
  Object.freeze({
    group: 'Health',
    method: 'GET',
    path: '/api/health',
    role: 'Public',
    purpose: 'Checks PostgreSQL connectivity (SELECT 1) and startup YOLO detector readiness.',
  }),
  Object.freeze({
    group: 'Auth',
    method: 'POST',
    path: '/api/auth/login',
    role: 'Public',
    purpose: 'Verifies OAuth2 form username/password against Argon2 hash and returns Bearer JWT + user.',
  }),
  Object.freeze({
    group: 'Auth',
    method: 'GET',
    path: '/api/auth/me',
    role: 'Officer | Admin',
    purpose: 'Returns the currently authenticated user profile from the Bearer JWT.',
  }),
  Object.freeze({
    group: 'Cycles',
    method: 'POST',
    path: '/api/cycle/run',
    role: 'Officer | Admin',
    purpose: 'Runs 4-lane ML pipeline under cycle_lock, persists CycleLog, broadcasts cycle_updated.',
  }),
  Object.freeze({
    group: 'Cycles',
    method: 'GET',
    path: '/api/cycle/latest',
    role: 'Public*',
    purpose: 'Returns latest CycleDecisionPayload alongside any currently active manual override.',
  }),
  Object.freeze({
    group: 'Cycles',
    method: 'GET',
    path: '/api/cycle/history?limit=20',
    role: 'Public*',
    purpose: 'Returns recent CycleHistoryItem rows ordered newest-first (limit 1..200).',
  }),
  Object.freeze({
    group: 'Snapshots',
    method: 'GET',
    path: '/api/snapshots/{lane}',
    role: 'Public*',
    purpose: 'Serves latest annotated JPEG for north, south, east, or west (Cache-Control: no-store).',
  }),
  Object.freeze({
    group: 'Overrides',
    method: 'GET',
    path: '/api/override',
    role: 'Public*',
    purpose: 'Returns the currently active manual green-hold override, or null.',
  }),
  Object.freeze({
    group: 'Overrides',
    method: 'GET',
    path: '/api/override/history?limit=20',
    role: 'Public*',
    purpose: 'Returns recent OverrideResponse audit entries ordered newest-first (limit 1..200).',
  }),
  Object.freeze({
    group: 'Overrides',
    method: 'POST',
    path: '/api/override',
    role: 'Officer | Admin',
    purpose: 'Closes any prior active override, activates manual green hold (201), broadcasts override_updated.',
  }),
  Object.freeze({
    group: 'Overrides',
    method: 'DELETE',
    path: '/api/override',
    role: 'Officer | Admin',
    purpose: 'Clears active manual override, stamps ended_at, broadcasts override_updated: null.',
  }),
  Object.freeze({
    group: 'Config',
    method: 'GET',
    path: '/api/config',
    role: 'Public*',
    purpose: 'Returns active JunctionConfig (zones_json, timing_config_json, updated_at).',
  }),
  Object.freeze({
    group: 'Config',
    method: 'PUT',
    path: '/api/zones/{lane}',
    role: 'Admin',
    purpose: 'Validates [0.0-1.0] polygon, updates DB + ml/config/zones.json, broadcasts config_updated.',
  }),
  Object.freeze({
    group: 'Config',
    method: 'PUT',
    path: '/api/config/timing',
    role: 'Admin',
    purpose: 'Validates timing bounds & PCU weights, persists to PostgreSQL, broadcasts config_updated.',
  }),
  Object.freeze({
    group: 'Clips',
    method: 'GET',
    path: '/api/config/clips',
    role: 'Public*',
    purpose: 'Returns file presence, size_bytes, updated_at, and snapshot_present for all 4 lane clips.',
  }),
  Object.freeze({
    group: 'Clips',
    method: 'POST',
    path: '/api/config/clips/{lane}',
    role: 'Admin',
    purpose: 'Validates .mp4 (<= 100 MB) via OpenCV and atomically replaces <lane>.mp4 + preview <lane>.jpg.',
  }),
  Object.freeze({
    group: 'Clips',
    method: 'DELETE',
    path: '/api/config/clips/{lane}',
    role: 'Admin',
    purpose: 'Removes a single lane MP4 clip and its stale preview JPEG under cycle_lock.',
  }),
  Object.freeze({
    group: 'Clips',
    method: 'DELETE',
    path: '/api/config/clips',
    role: 'Admin',
    purpose: 'Clears all 4 canonical lane MP4 clips and stale JPEG snapshots under cycle_lock.',
  }),
]);

/**
 * Exact /ws/cycles pushed event contract from backend/app/ws.py and routers.
 */
export const WS_EVENTS = Object.freeze([
  Object.freeze({
    type: 'initial_state',
    trigger: 'Immediately on WS /ws/cycles connect (short-lived async DB session)',
    payloadShape: '{ cycle: CycleDecisionPayload | null, active_override: OverrideResponse | null, config: JunctionConfigResponse | null }',
    clientAction: 'Hydrates cycle, cycleReceivedAt, activeOverride, config, and bumps snapshotVersion.',
  }),
  Object.freeze({
    type: 'cycle_updated',
    trigger: 'Broadcast after POST /api/cycle/run commits CycleLog',
    payloadShape: 'CycleDecisionPayload (Section 6 JSON contract)',
    clientAction: 'Updates cycle, resets cycleReceivedAt = Date.now(), refreshes snapshots & cycleHistory.',
  }),
  Object.freeze({
    type: 'override_updated',
    trigger: 'Broadcast after POST /api/override or DELETE /api/override',
    payloadShape: 'OverrideResponse (on activate) | null (on clear)',
    clientAction: 'Updates activeOverride immediately (locking or releasing signal pods) & refreshes overrideHistory.',
  }),
  Object.freeze({
    type: 'config_updated',
    trigger: 'Broadcast after PUT /api/zones/{lane} or PUT /api/config/timing',
    payloadShape: 'JunctionConfigResponse',
    clientAction: 'Updates active config state so all connected Admin calibration decks stay synchronized.',
  }),
]);
