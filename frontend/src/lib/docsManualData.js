/**
 * Pure, verified ground-truth documentation data and independent Golden Cycle
 * math verifier for the /docs Technical Manual & System Documentation Page.
 *
 * Every table, column, JSON key, formula, REST route, UI component, and
 * WebSocket event is aligned verbatim with backend/, ml/, and frontend/ source modules.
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
      'Plain-language guide for Visitors, Officers, and Admins — including how every timing knob works.',
  }),
  Object.freeze({
    id: 'data-flow',
    number: '02',
    code: 'CH-02 // DATA FLOW',
    shortTitle: 'Data Flow',
    title: 'Developer End-to-End Data Flow',
    subtitle:
      'Exact file-to-page action traces and one verified "Golden Cycle" followed across 6 handoffs.',
  }),
  Object.freeze({
    id: 'database',
    number: '03',
    code: 'CH-03 // DATABASE SCHEMA',
    shortTitle: 'Database Schema',
    title: 'Database Schema & ER Diagram',
    subtitle:
      'Visual PostgreSQL ER diagram, how to read 1:N relationships, and where every page reads and writes.',
  }),
  Object.freeze({
    id: 'math',
    number: '04',
    code: 'CH-04 // TIMING MATH',
    shortTitle: 'Timing Math',
    title: 'The Math Behind GreenWave AI',
    subtitle:
      'Visual breakdown of PCU weights, normalized polygons, Green Pool safety bounds, and clamping.',
  }),
  Object.freeze({
    id: 'faq',
    number: '05',
    code: 'CH-05 // FAILURE PLAYBOOK',
    shortTitle: 'Safety & FAQ',
    title: 'Failure Modes, Safety Playbook & FAQ',
    subtitle:
      'What operators see when cameras, networks, or configs misbehave — plus concise answers to common questions.',
  }),
  Object.freeze({
    id: 'api',
    number: '06',
    code: 'CH-06 // API & WEBSOCKET',
    shortTitle: 'API & WebSocket',
    title: 'API & WebSocket Contract Cheat Sheet',
    subtitle:
      'All 18 FastAPI REST routes grouped by domain and the 4 live /ws/cycles push events.',
  }),
]);

const VALID_CHAPTER_IDS = new Set(DOCS_CHAPTERS.map((ch) => ch.id));

/**
 * Normalize a location hash or chapter id (e.g. '#math', 'math', '#unknown')
 * into a canonical chapter ID, safely defaulting to 'manual'.
 */
export function resolveDocsChapterId(hashOrId) {
  if (typeof hashOrId !== 'string') {
    return DOCS_CHAPTERS[0].id;
  }
  const cleaned = hashOrId.trim().replace(/^#+/, '').toLowerCase();
  return VALID_CHAPTER_IDS.has(cleaned) ? cleaned : DOCS_CHAPTERS[0].id;
}

export const OPERATOR_ROLES_MATRIX = Object.freeze([
  Object.freeze({
    role: 'Visitor',
    badge: 'PUBLIC',
    accessScope: 'Landing page (/) and Technical Manual (/docs)',
    liveControl: 'None — Dashboard redirects to /login',
    adminCalibration: 'None',
  }),
  Object.freeze({
    role: 'Officer',
    badge: 'JWT · OFFICER',
    accessScope: 'Live Control Deck (/dashboard) in V1 or V2 layout',
    liveControl: 'Run ML cycles; activate and clear Emergency Override',
    adminCalibration: 'View active config only (edits locked)',
  }),
  Object.freeze({
    role: 'Admin',
    badge: 'JWT · ADMIN',
    accessScope: 'Full Control Deck + Junction Calibration Deck',
    liveControl: 'All Officer actions + full History & Audit review',
    adminCalibration: 'Upload/clear clips, edit polygons, timings & PCU weights',
  }),
]);

export const TIMING_KNOBS_GUIDE = Object.freeze([
  Object.freeze({
    id: 'cycle',
    key: 'cycle_seconds',
    uiLabel: 'Cycle (s)',
    example: '84s demo · 300s default',
    tone: 'neutral',
    summary:
      'Total seconds for all 4 approaches (North, South, East, West) to receive one complete turn.',
  }),
  Object.freeze({
    id: 'yellow',
    key: 'yellow_s',
    uiLabel: 'Yellow (s)',
    example: '4s per lane',
    tone: 'amber',
    summary:
      'Warning interval at the end of every green phase so approaching drivers can stop safely.',
  }),
  Object.freeze({
    id: 'all-red',
    key: 'all_red_s',
    uiLabel: 'All-Red (s)',
    example: '2s per lane',
    tone: 'red',
    summary:
      'Brief full-stop safety buffer where all 4 directions stay Red until the intersection box clears.',
  }),
  Object.freeze({
    id: 'green-pool',
    key: 'G_total',
    uiLabel: 'Green Pool (G_total)',
    example: 'Cycle − 4 × (Yellow + All-Red)',
    tone: 'green',
    summary:
      'The remaining seconds actually available to split as Green time across all 4 approaches after mandatory clearance is reserved.',
    examples: Object.freeze([
      Object.freeze({
        label: 'Fast Demo Cycle',
        cycle: '84s cycle',
        clearance: '24s clearance',
        pool: '60s Green Pool',
      }),
      Object.freeze({
        label: 'Standard Default',
        cycle: '300s cycle',
        clearance: '24s clearance',
        pool: '276s Green Pool',
      }),
    ]),
  }),
  Object.freeze({
    id: 'min-max-green',
    key: 'min_green_s / max_green_s',
    uiLabel: 'Min Green & Max Green',
    example: '15s floor · 120s ceiling',
    tone: 'info',
    summary:
      'Safety floor (15s so short queues still clear) and ceiling (120s so one jammed lane never starves the junction). Save stays disabled unless 4 × Min Green <= Green Pool <= 4 × Max Green so a mathematically safe split is guaranteed.',
  }),
]);

export const OPERATOR_GUIDE_CARDS = Object.freeze([
  Object.freeze({
    step: '01',
    tag: 'ACCESS & LAYOUT',
    title: 'Sign In & Switch Between V1 and V2',
    bullets: Object.freeze([
      Object.freeze({
        lead: 'Role-gated login:',
        text: 'Open Login or Dashboard from the rack navbar and sign in with your Officer or Admin credentials.',
      }),
      Object.freeze({
        lead: 'Instant layout switch:',
        text: 'Toggle V1 (flat classic layout) or V2 (matte hardware deck) in HeaderBar; your choice persists locally.',
      }),
    ]),
  }),
  Object.freeze({
    step: '02',
    tag: 'LIVE TELEMETRY',
    title: 'Read the Live Control Deck',
    bullets: Object.freeze([
      Object.freeze({
        lead: 'Signal pods & SCAN-MK4 radar:',
        text: 'IntersectionVisualizerV2 shows live Red/Yellow/Green pods and directional congestion blips in real time.',
      }),
      Object.freeze({
        lead: '4-lane camera cards:',
        text: 'LaneGridV2 displays annotated JPEG snapshots, per-class vehicle counts, PCU load, and camera health (OK vs. ERROR).',
      }),
    ]),
  }),
  Object.freeze({
    step: '03',
    tag: 'CYCLE EXECUTION',
    title: 'Run an On-Demand ML Cycle vs. Automatic Countdown',
    bullets: Object.freeze([
      Object.freeze({
        lead: 'Smooth local countdown:',
        text: 'Once a cycle arrives, the browser steps through Green, Yellow, and All-Red every second without server polling.',
      }),
      Object.freeze({
        lead: 'On-demand recompute:',
        text: 'Click Run ML Cycle in OperatorControls to re-sample all 4 clips through YOLO and push fresh timings everywhere.',
      }),
    ]),
  }),
  Object.freeze({
    step: '04',
    tag: 'EMERGENCY CONTROL',
    title: 'Activate & Release Emergency Override',
    bullets: Object.freeze([
      Object.freeze({
        lead: 'Lock a corridor:',
        text: 'Pick a lane, enter a mandatory reason, and activate Override to hold that lane Green while locking all other 3 Red.',
      }),
      Object.freeze({
        lead: 'Full audit trail:',
        text: 'The automatic countdown pauses and logs your username and start time; clicking Clear Override stamps ended_at and resumes cycling.',
      }),
    ]),
  }),
  Object.freeze({
    step: '05',
    tag: 'ADMIN CALIBRATION',
    title: 'Calibrate Clips, Polygons, Timings & PCU Weights',
    bullets: Object.freeze([
      Object.freeze({
        lead: 'Clips & waiting boxes:',
        text: 'In AdminConfigPanelV2, upload or clear North/South/East/West .mp4 feeds inside CAM-SRC // LANE VIDEO FEEDS and drag the 4 normalized polygon corners.',
      }),
      Object.freeze({
        lead: 'Timings & 5-channel PCU:',
        text: 'Adjust Cycle, Yellow, All-Red, and Min/Max Green with live Green Pool validation, then tune the 5-channel PCU weights.',
      }),
    ]),
  }),
  Object.freeze({
    step: '06',
    tag: 'GOVERNANCE & AUDIT',
    title: 'Audit Past Cycles & Manual Overrides',
    bullets: Object.freeze([
      Object.freeze({
        lead: 'Cycle History:',
        text: 'Inspect past ML runs in HistoryAuditTabsV2, including priority order, per-lane PCU/green seconds, and fallback flags.',
      }),
      Object.freeze({
        lead: 'Override Audit Log:',
        text: 'Review every manual green hold with operator username, held lane, reason text, and exact start/end timestamps.',
      }),
    ]),
  }),
]);

export const CORE_ACTION_TRACES = Object.freeze([
  Object.freeze({
    id: 'run-cycle',
    label: 'Run ML Cycle',
    tag: 'TRACE-01',
    role: 'Officer | Admin',
    nodes: Object.freeze([
      'OperatorControls.jsx',
      'POST /api/cycle/run',
      'routers/cycles.py',
      'ml/pipeline.py',
      'ml/detector.py',
      'ml/timing.py',
      'cycle_logs',
      'ws.py (/ws/cycles)',
      'useTrafficStore.js',
      'signalTimeline.js',
      'IntersectionVisualizerV2.jsx / LaneGridV2.jsx / HistoryAuditTabsV2.jsx',
    ]),
  }),
  Object.freeze({
    id: 'emergency-override',
    label: 'Emergency Override',
    tag: 'TRACE-02',
    role: 'Officer | Admin',
    nodes: Object.freeze([
      'OperatorControls.jsx',
      'POST /api/override',
      'routers/overrides.py',
      'override_logs',
      'ws.py (/ws/cycles)',
      'useTrafficStore.js',
      'IntersectionVisualizerV2.jsx / HistoryAuditTabsV2.jsx',
    ]),
  }),
  Object.freeze({
    id: 'admin-calibration',
    label: 'Admin Clip & Calibration Update',
    tag: 'TRACE-03',
    role: 'Admin Only',
    nodes: Object.freeze([
      'AdminConfigPanelV2.jsx',
      'routers/clips.py & routers/zones.py',
      'CLIPS_DIR / SNAPSHOTS_DIR / junction_configs',
      'ws.py (/ws/cycles)',
      'useTrafficStore.js',
      'AdminConfigPanelV2.jsx',
    ]),
  }),
]);

export const DATA_FLOW_STAGES = Object.freeze([
  Object.freeze({ step: '01', label: '1. Clips & Zones' }),
  Object.freeze({ step: '02', label: '2. YOLO & Polygon Filter' }),
  Object.freeze({ step: '03', label: '3. Window Summary' }),
  Object.freeze({ step: '04', label: '4. PCU & Timing Engine' }),
  Object.freeze({ step: '05', label: '5. FastAPI & PostgreSQL' }),
  Object.freeze({ step: '06', label: '6. WebSocket & Live UI' }),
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

export const PCU_VISUAL_WEIGHTS = Object.freeze([
  Object.freeze({ label: 'Bicycle', key: 'bicycle', weight: 0.2 }),
  Object.freeze({ label: 'Motorcycle', key: 'motorcycle', weight: 0.5 }),
  Object.freeze({ label: 'Car', key: 'car', weight: 1.0 }),
  Object.freeze({ label: 'Bus', key: 'bus', weight: 3.0 }),
  Object.freeze({ label: 'Truck', key: 'truck', weight: 3.5 }),
]);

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
      processSummary:
        'When an operator triggers a cycle, the backend resolves the four canonical lane clips (north/south/east/west.mp4) and loads the active waiting-zone polygons and timing rules from PostgreSQL. Each clip is prepared for a 5-second sampling window at 2 FPS so detection stays fast and deterministic.',
      handoff: Object.freeze({
        from: 'OperatorControls.jsx -> POST /api/cycle/run -> backend/app/services/traffic_service.py',
        fromLines: Object.freeze([
          'OperatorControls.jsx',
          'POST /api/cycle/run',
          'backend/app/services/traffic_service.py',
        ]),
        dataPassed: '4 lane MP4 paths, active zones_json and timing_config_json (2 FPS for 5 s)',
        to: 'ml/pipeline.py (TrafficPipeline.run_cycle)',
        toLines: Object.freeze([
          'ml/pipeline.py',
          'TrafficPipeline.run_cycle',
        ]),
      }),
      backendFiles: Object.freeze([
        'backend/app/routers/cycles.py',
        'backend/app/services/traffic_service.py',
        'ml/pipeline.py',
        'ml/config_loader.py',
      ]),
      frontendPages: Object.freeze([
        '/dashboard',
        'OperatorControls.jsx',
        'AdminConfigPanelV2.jsx',
      ]),
      highlights: Object.freeze([
        Object.freeze({ label: 'Lane clips', value: '4', subtext: 'north, south, east, west' }),
        Object.freeze({ label: 'Sampled per clip', value: '10 frames', subtext: '2 FPS for 5 s' }),
        Object.freeze({ label: 'Signal config', value: '300 s', subtext: 'cycle, 4 zones' }),
      ]),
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
      processSummary:
        'The preloaded yolo26n.pt model detects only the 5 target vehicle classes at confidence >= 0.35 on every sampled frame. Each box bottom-center (where tires touch the road) is tested against the lane waiting-zone polygon so opposite-lane vehicles are marked "(out)" and excluded.',
      handoff: Object.freeze({
        from: 'ml/pipeline.py (per-lane loop)',
        fromLines: Object.freeze([
          'ml/pipeline.py',
          'per-lane sampling loop',
        ]),
        dataPassed: '1280×720 BGR frames and normalized polygon scaled to pixel coordinates',
        to: 'ml/detector.py (count_frame -> filter_detections_in_zone)',
        toLines: Object.freeze([
          'ml/detector.py',
          'count_frame',
          'filter_detections_in_zone',
        ]),
      }),
      backendFiles: Object.freeze([
        'ml/detector.py',
        'ml/constants.py',
        'ml/snapshots/{lane}.jpg',
      ]),
      frontendPages: Object.freeze(['/dashboard', 'LaneGridV2.jsx', 'AdminConfigPanelV2.jsx']),
      highlights: Object.freeze([
        Object.freeze({ label: 'Model', value: 'yolo26n.pt', subtext: 'preloaded at startup' }),
        Object.freeze({ label: 'Vehicle classes', value: '5', subtext: 'bike, moto, car, bus, truck' }),
        Object.freeze({ label: 'Confidence', value: '>= 0.35', subtext: 'bottom-center zone test' }),
      ]),
      inputSummary:
        'Decoded 1280x720 BGR video frame + north normalized polygon scaled via scale_polygon() to [[683,357], [914,348], [1268,551], [793,706]].',
      whatHappens:
        'Preloaded yolo26n.pt runs once per sampled frame restricted to COCO vehicle classes [1, 2, 3, 5, 7] at conf >= 0.35. For each detection, filter_detections_in_zone() computes bottom_center = ((x1 + x2) / 2, y2) and runs cv2.pointPolygonTest(polygon, bottom_center, False) >= 0.',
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
      processSummary:
        'Per-frame counts are averaged across the 10 sampled frames per lane to smooth single-frame flicker, and the busiest frame is saved as ml/snapshots/{lane}.jpg for operator review. TrafficPipeline packages all 4 lane dictionaries alongside camera health and average confidence for the timing engine.',
      handoff: Object.freeze({
        from: 'ml/detector.py (count_video_window) -> ml/pipeline.py',
        fromLines: Object.freeze([
          'ml/detector.py',
          'count_video_window',
          'ml/pipeline.py',
        ]),
        dataPassed: '4-lane averaged lane_counts, camera_status and avg_detection_confidence (0.84)',
        to: 'ml/timing.py (allocate_cycle)',
        toLines: Object.freeze([
          'ml/timing.py',
          'allocate_cycle',
        ]),
      }),
      backendFiles: Object.freeze([
        'ml/detector.py',
        'ml/pipeline.py',
        'ml/timing.py',
      ]),
      frontendPages: Object.freeze(['/dashboard', 'LaneGridV2.jsx']),
      highlights: Object.freeze([
        Object.freeze({ label: 'Peak approach', value: 'East (49)', subtext: '26 car, 14 moto, 5 bus, 4 truck' }),
        Object.freeze({ label: 'Camera health', value: '4 / 4 ok', subtext: 'fallback_mode = false' }),
        Object.freeze({ label: 'Avg confidence', value: '0.84', subtext: 'across in-zone detections' }),
      ]),
      inputSummary:
        'Per-frame in-zone class counts across the 5-second sampling window (10 frames per lane) plus frame confidences and camera read health.',
      whatHappens:
        'count_video_window() averages each class count across sampled frames with int(round(count_sums[label] / frames_sampled)), writes the highest-density annotated frame to ml/snapshots/{lane}.jpg, and hands TrafficPipeline a clean 4-lane dictionary for allocate_cycle().',
      outputLabel: 'Exact Arguments Passed to allocate_cycle()',
      outputJson: JSON.stringify(GOLDEN_ENGINE_INPUT, null, 2),
    }),
    Object.freeze({
      step: '04',
      code: 'STAGE-04 // TIMING ENGINE',
      title: 'PCU & Timing Engine -> Cycle Plan Output',
      sourceModule: 'ml/timing.py (calculate_pcu · allocate_cycle)',
      processSummary:
        'Pure Python converts each lane into a PCU demand score, reserves 24s for mandatory Yellow + All-Red clearance, and allocates the 276s Green Pool proportionally. Iterative clamping caps East at 120s (max) and lifts West to 15s (min), then splits the remaining 141s cleanly across North and South.',
      handoff: Object.freeze({
        from: 'ml/timing.py (calculate_pcu -> _allocate_proportional_greens)',
        fromLines: Object.freeze([
          'ml/timing.py',
          'calculate_pcu',
          '_allocate_proportional_greens',
        ]),
        dataPassed: 'Section 6 CycleDecisionPayload (priority_order, green_s, phase_total_s, clamped)',
        to: 'backend/app/services/traffic_service.py (run_and_persist_cycle)',
        toLines: Object.freeze([
          'backend/app/services/traffic_service.py',
          'run_and_persist_cycle',
        ]),
      }),
      backendFiles: Object.freeze(['ml/timing.py', 'backend/app/services/traffic_service.py']),
      frontendPages: Object.freeze(['/dashboard', 'IntersectionVisualizerV2.jsx', 'LaneGridV2.jsx']),
      highlights: Object.freeze([
        Object.freeze({ label: 'East (capped)', value: '120 s', subtext: '62.0 PCU · clamped max' }),
        Object.freeze({ label: 'North / South', value: '84 s / 57 s', subtext: '30.5 / 20.5 PCU · proportional' }),
        Object.freeze({ label: 'West (floor)', value: '15 s', subtext: '4.0 PCU · clamped min' }),
      ]),
      inputSummary:
        'lane_counts (East 62.0 PCU, North 30.5, South 20.5, West 4.0) + default timing_config (300 s cycle, 4 s yellow, 2 s all-red, 15-120 s green bounds).',
      whatHappens:
        'The pure-Python allocator computes clearance_total = 24 s and green_pool = 276 s, checks 60 <= 276 <= 480, locks East at 120 s "max" and West at 15 s "min", splits the remaining 141 s across North (84 s) and South (57 s), and emits the Section 6 JSON contract.',
      outputLabel: 'Section 6 CycleDecisionPayload Output',
      outputJson: JSON.stringify(GOLDEN_CYCLE_PAYLOAD, null, 2),
    }),
    Object.freeze({
      step: '05',
      code: 'STAGE-05 // API & POSTGRES',
      title: 'FastAPI Validation & PostgreSQL Persistence',
      sourceModule: 'backend/app/routers/cycles.py · services/traffic_service.py',
      processSummary:
        'FastAPI runs the pipeline off the event loop under an async lock so concurrent requests never collide, then inserts one CycleLog row into PostgreSQL storing the complete 4-lane JSONB payload. After Pydantic validates the exact schema, the router hands the serialized cycle to the WebSocket broadcaster.',
      handoff: Object.freeze({
        from: 'backend/app/services/traffic_service.py -> backend/app/routers/cycles.py',
        fromLines: Object.freeze([
          'backend/app/services/traffic_service.py',
          'backend/app/routers/cycles.py',
        ]),
        dataPassed: 'Committed CycleLog (payload_json JSONB) and validated CycleDecisionPayload',
        to: 'PostgreSQL cycle_logs + backend/app/ws.py (ConnectionManager.broadcast_json)',
        toLines: Object.freeze([
          'PostgreSQL cycle_logs',
          'backend/app/ws.py',
          'ConnectionManager.broadcast_json',
        ]),
      }),
      backendFiles: Object.freeze([
        'backend/app/services/traffic_service.py',
        'backend/app/routers/cycles.py',
        'backend/app/schemas.py',
        'backend/app/models.py',
        'backend/app/ws.py',
      ]),
      frontendPages: Object.freeze(['/dashboard', 'HistoryAuditTabsV2.jsx']),
      highlights: Object.freeze([
        Object.freeze({ label: 'Persisted table', value: 'cycle_logs', subtext: 'payload_json JSONB column' }),
        Object.freeze({ label: 'Concurrency guard', value: 'cycle_lock', subtext: 'asyncio.Lock on app.state' }),
        Object.freeze({ label: 'WS broadcast', value: 'cycle_updated', subtext: 'pushed to all live clients' }),
      ]),
      inputSummary:
        'Authenticated POST /api/cycle/run request + raw dictionary returned from asyncio.to_thread(pipeline.run_cycle) under app.state.cycle_lock.',
      whatHappens:
        'run_and_persist_cycle() inserts a single CycleLog row into PostgreSQL via async SQLAlchemy (SessionLocal), validates the response through CycleDecisionPayload.model_validate(), and calls ws_manager.broadcast_json("cycle_updated", ...).',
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
      processSummary:
        'Every connected dashboard receives the cycle_updated push over /ws/cycles and stores cycle + cycleReceivedAt in Zustand. From there, signalTimeline.js ticks locally every 1 second to drive signal pods, SCAN-MK4 radar blips, camera cards, and cycle history with zero per-second server polling.',
      handoff: Object.freeze({
        from: 'backend/app/ws.py (/ws/cycles) -> frontend/src/store/useTrafficStore.js',
        fromLines: Object.freeze([
          'backend/app/ws.py (/ws/cycles)',
          'frontend/src/store/useTrafficStore.js',
        ]),
        dataPassed: '{ type: "cycle_updated", data } -> computeSignalState(cycle, override, elapsed)',
        to: 'IntersectionVisualizerV2.jsx · LaneGridV2.jsx · HistoryAuditTabsV2.jsx',
        toLines: Object.freeze([
          'IntersectionVisualizerV2.jsx',
          'LaneGridV2.jsx',
          'HistoryAuditTabsV2.jsx',
        ]),
      }),
      backendFiles: Object.freeze(['backend/app/ws.py', 'backend/app/routers/cycles.py']),
      frontendPages: Object.freeze([
        '/dashboard',
        'useTrafficStore.js',
        'signalTimeline.js',
        'IntersectionVisualizerV2.jsx',
        'LaneGridV2.jsx',
        'HistoryAuditTabsV2.jsx',
      ]),
      highlights: Object.freeze([
        Object.freeze({ label: 'Live push event', value: 'cycle_updated', subtext: 'received once per cycle' }),
        Object.freeze({ label: 'Client timer', value: '1 s tick', subtext: 'zero per-second polling' }),
        Object.freeze({ label: 'State at t = 10 s', value: 'East GREEN', subtext: '110 s green remaining' }),
      ]),
      inputSummary:
        'JSON envelope pushed over WS /ws/cycles to all connected authenticated dashboard clients.',
      whatHappens:
        'useTrafficStore.connectWs() parses { type: "cycle_updated", data }, sets cycleReceivedAt = Date.now(), bumps snapshotVersion, and lets computeSignalState() animate lenses, radar blips, and countdowns locally.',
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

  const priorityOrder = [...LANES].sort((a, b) => {
    if (pcuScores[b] !== pcuScores[a]) {
      return pcuScores[b] - pcuScores[a];
    }
    return LANES.indexOf(a) - LANES.indexOf(b);
  });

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
      'FK user_id -> users.id (ON DELETE RESTRICT)',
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

export const ER_LEGEND_ITEMS = Object.freeze([
  Object.freeze({
    id: 'cardinality',
    marker: '1 : N',
    tone: 'neutral',
    title: 'One-to-Many Relationship',
    detail:
      'One parent record links to many child records — for example, one operator in users can create many emergency holds in override_logs.',
  }),
  Object.freeze({
    id: 'hard-fk',
    marker: 'SOLID GREEN',
    tone: 'accent',
    title: 'Hard SQL Foreign Key (ON DELETE RESTRICT)',
    detail:
      'PostgreSQL enforces override_logs.user_id -> users.id directly and blocks deleting any user who has recorded an audit entry.',
  }),
  Object.freeze({
    id: 'logical-link',
    marker: 'DASHED BLUE',
    tone: 'info',
    title: 'Logical Link via junction_id ("JUNC-01")',
    detail:
      'junction_configs, cycle_logs, and override_logs share the same junction_id string so history stays queryable without rigid FK locks.',
  }),
]);

export const TABLE_DATA_FLOW = Object.freeze([
  Object.freeze({
    table: 'users',
    whoWrites: 'Startup seeder (backend/app/seed.py) creates local officer & admin accounts',
    whatStored: 'Unique username, Argon2 password hash, role ("officer" or "admin"), and created_at.',
    whoReads: 'LoginPage.jsx & useTrafficStore.js via POST /api/auth/login and GET /api/auth/me',
  }),
  Object.freeze({
    table: 'junction_configs',
    whoWrites: 'AdminConfigPanelV2.jsx via PUT /api/zones/{lane} and PUT /api/config/timing',
    whatStored: 'Active normalized [0.0-1.0] polygons (zones_json) and timing/PCU rules (timing_config_json).',
    whoReads: 'AdminConfigPanelV2.jsx (via GET /api/config & WS config_updated) and ml/pipeline.py on every cycle run',
  }),
  Object.freeze({
    table: 'cycle_logs',
    whoWrites: 'OperatorControls.jsx ("Run ML Cycle") via POST /api/cycle/run -> traffic_service.py',
    whatStored: 'Immutable Section 6 decision JSONB (all 4 lanes counts, PCU, green_s, clamps) plus fallback_mode.',
    whoReads: 'IntersectionVisualizerV2.jsx, LaneGridV2.jsx & HistoryAuditTabsV2.jsx via /ws/cycles and GET /api/cycle/history',
  }),
  Object.freeze({
    table: 'override_logs',
    whoWrites: 'OperatorControls.jsx via POST /api/override (activate) and DELETE /api/override (clear)',
    whatStored: 'Operator user_id, held lane, plain-text reason, active flag, started_at, and ended_at.',
    whoReads: 'IntersectionVisualizerV2.jsx, OperatorControls.jsx & HistoryAuditTabsV2.jsx via /ws/cycles and GET /api/override/history',
  }),
]);

export const FAILURE_PLAYBOOK = Object.freeze([
  Object.freeze({
    scenario: 'Camera feed missing, unreadable, or corrupt',
    headline: 'A camera feed fails or its MP4 clip is deleted',
    badge: 'FALLBACK',
    tone: 'amber',
    summary:
      'That approach is flagged ERROR while the allocator switches all 4 lanes to an equal Green split (69s each on a 300s cycle). A Fallback warning banner alerts the operator so one broken camera never starves traffic.',
    detection: 'OpenCV raises FileNotFoundError / RuntimeError in ml/pipeline.py',
    technicalTrigger: 'ml/pipeline.py · camera_status[lane] = "error" · fallback_mode = true',
    behavior:
      'That lane is marked camera_status[lane] = "error" with zero counts and data_quality.fallback_mode = true. allocate_cycle() switches all 4 lanes to equal green splits (G_total / 4 = 69 s each on a 300 s cycle).',
  }),
  Object.freeze({
    scenario: 'Zero vehicles in all 4 lanes (total_pcu = 0)',
    headline: 'All four approaches are completely empty (0 vehicles)',
    badge: 'GUARD',
    tone: 'info',
    summary:
      'A built-in zero-division guard skips proportional division and splits the Green Pool evenly (69s per lane for 300s). Cameras stay healthy (fallback_mode remains false) with no false alarms.',
    detection: 'sum(pcu_scores.values()) == 0 in ml/timing.py',
    technicalTrigger: 'ml/timing.py · total_pcu == 0 -> _split_equally(green_pool)',
    behavior:
      'A deterministic zero-division guard bypasses proportional scaling and splits G_total equally across all 4 approaches while keeping fallback_mode = false.',
  }),
  Object.freeze({
    scenario: 'Mid-cycle Emergency Override activated',
    headline: 'An officer activates Emergency Override mid-cycle',
    badge: 'OVERRIDE',
    tone: 'red',
    summary:
      'The selected approach immediately locks Green while the other 3 lanes lock Red, pausing the automatic countdown. Every activation and release is logged to PostgreSQL with username, reason, and timestamps.',
    detection: 'POST /api/override with lane + non-blank reason',
    technicalTrigger: 'routers/overrides.py -> override_logs · WS override_updated -> computeSignalState()',
    behavior:
      'Prior active overrides close cleanly, a new active row is inserted and broadcast over /ws/cycles, and computeSignalState() locks the chosen lane Green and others Red.',
  }),
  Object.freeze({
    scenario: 'WebSocket connection drops mid-shift',
    headline: 'The browser loses its WebSocket connection mid-shift',
    badge: 'AUTO-RECONNECT',
    tone: 'info',
    summary:
      'The local 1-second timer keeps stepping smoothly through the last received cycle while the store retries automatically with exponential backoff (1s up to 15s). Reconnecting immediately resyncs live state.',
    detection: 'socket.onclose in useTrafficStore.js',
    technicalTrigger: 'useTrafficStore.js · wsStatus = "reconnecting" · WS initial_state',
    behavior:
      'wsStatus shifts to "reconnecting" with exponential backoff capped at 15 s while local countdown continues and reconnect hydrates initial_state.',
  }),
  Object.freeze({
    scenario: 'Invalid admin timing configuration submitted',
    headline: 'An admin enters impossible cycle or min/max green numbers',
    badge: 'VALIDATION',
    tone: 'accent',
    summary:
      'The live Green Pool preview turns invalid and disables Save before the request is sent. Even if called directly via API, FastAPI rejects the payload with HTTP 422 before touching PostgreSQL.',
    detection: 'TimingConfigUpdateRequest validator & live UI Green Pool check',
    technicalTrigger: 'AdminConfigPanelV2.jsx (computeGreenPoolPreview) · backend/app/schemas.py (HTTP 422)',
    behavior:
      'If 4 * min_green_s <= G_total <= 4 * max_green_s fails, the Admin form disables Save and the backend rejects the request with HTTP 422.',
  }),
]);

export const FAQ_ITEMS = Object.freeze([
  Object.freeze({
    id: 'local-tick-vs-polling',
    question: 'Why does the dashboard tick locally every second instead of polling the server?',
    answer:
      'The backend sends the complete deterministic cycle plan once over /ws/cycles whenever a cycle runs or a client connects. Zustand stores cycle + cycleReceivedAt, and signalTimeline.js computes the active lane, phase, and countdown locally every second — keeping network load low and transitions smooth.',
  }),
  Object.freeze({
    id: 'camera-offline-fallback',
    question: 'What happens if one camera feed goes offline or its MP4 clip is deleted?',
    answer:
      'TrafficPipeline catches the unreadable file, marks camera_status[lane] = "error", and sets fallback_mode = true. ml/timing.py then switches all 4 lanes to equal green splits (69s each on a 300s cycle) so one faulty feed never starves the intersection.',
  }),
  Object.freeze({
    id: 'officer-vs-admin',
    question: 'What is the exact boundary between Officer and Admin permissions?',
    answer:
      'Officers can view the live Control Deck, run on-demand ML cycles, and activate or release Emergency Overrides. Only Admins pass the backend require_admin guard required to edit waiting-zone polygons, update timing/PCU rules, or upload and clear lane MP4 clips.',
  }),
  Object.freeze({
    id: 'waiting-zone-polygons',
    question: 'How does GreenWave AI ignore opposite-lane or cross-street traffic?',
    answer:
      'Each approach has a calibrated normalized [0.0–1.0] polygon covering only the incoming waiting queue. ml/detector.py checks each bounding box bottom-center ((x1 + x2) / 2, y2) via cv2.pointPolygonTest >= 0 and skips anything outside the box (annotated as "(out)").',
  }),
  Object.freeze({
    id: 'empty-intersection',
    question: 'Does an empty intersection (0 vehicles in all lanes) cause a divide-by-zero crash?',
    answer:
      'No. ml/timing.py checks total_pcu == 0 before proportional division and distributes G_total equally across all four approaches while keeping fallback_mode = false.',
  }),
  Object.freeze({
    id: 'pcu-vs-raw-counts',
    question: 'Why use Passenger Car Units (PCU) instead of raw vehicle counts?',
    answer:
      'A bus (3.0) or truck (3.5) occupies far more road length and accelerates much slower than a bicycle (0.2) or car (1.0). PCU weighting reflects real queue discharge time so heavy approaches clear cleanly.',
  }),
  Object.freeze({
    id: 'safety-clamps-clearance',
    question: 'Can the AI ever assign a 2-second green or skip Yellow and All-Red clearance?',
    answer:
      'Never. Clearance time (4 × (yellow_s + all_red_s)) is reserved upfront before green allocation begins, and every lane green is clamped inside [min_green_s, max_green_s] (default 15s–120s) with strict server-side validation.',
  }),
  Object.freeze({
    id: 'postgres-plus-ws',
    question: 'Why use PostgreSQL alongside WebSockets instead of keeping state in memory?',
    answer:
      'WebSockets keep connected screens synchronized in sub-second real time, while PostgreSQL provides durable accounts, persistent junction configs, immutable cycle_logs history, and tamper-evident override_logs for governance.',
  }),
  Object.freeze({
    id: 'atomic-clip-uploads',
    question: 'How does uploading a new MP4 clip avoid breaking an in-progress ML cycle?',
    answer:
      'POST /api/config/clips/{lane} validates the .mp4 (<= 100 MB) in a temp file, decodes a preview frame with OpenCV, and acquires app.state.cycle_lock before atomically swapping <lane>.mp4 and <lane>.jpg with os.replace().',
  }),
]);

/**
 * All 18 real FastAPI REST routes verified across backend/app/routers/.
 */
export const API_ENDPOINTS = Object.freeze([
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
    role: 'Officer / Admin',
    purpose: 'Returns the currently authenticated user profile from the Bearer JWT.',
  }),
  Object.freeze({
    group: 'Cycles, Snapshots & Health',
    method: 'GET',
    path: '/api/health',
    role: 'Public',
    purpose: 'Checks PostgreSQL connectivity (SELECT 1) and startup YOLO detector readiness.',
  }),
  Object.freeze({
    group: 'Cycles, Snapshots & Health',
    method: 'POST',
    path: '/api/cycle/run',
    role: 'Officer / Admin',
    purpose: 'Runs 4-lane ML pipeline under cycle_lock, persists CycleLog, broadcasts cycle_updated.',
  }),
  Object.freeze({
    group: 'Cycles, Snapshots & Health',
    method: 'GET',
    path: '/api/cycle/latest',
    role: 'Public*',
    purpose: 'Returns latest CycleDecisionPayload alongside any currently active manual override.',
  }),
  Object.freeze({
    group: 'Cycles, Snapshots & Health',
    method: 'GET',
    path: '/api/cycle/history?limit=20',
    role: 'Public*',
    purpose: 'Returns recent CycleHistoryItem rows ordered newest-first (limit 1..200).',
  }),
  Object.freeze({
    group: 'Cycles, Snapshots & Health',
    method: 'GET',
    path: '/api/snapshots/{lane}',
    role: 'Public*',
    purpose: 'Serves latest annotated JPEG for north, south, east, or west (Cache-Control: no-store).',
  }),
  Object.freeze({
    group: 'Emergency Override',
    method: 'GET',
    path: '/api/override',
    role: 'Public*',
    purpose: 'Returns the currently active manual green-hold override, or null.',
  }),
  Object.freeze({
    group: 'Emergency Override',
    method: 'GET',
    path: '/api/override/history?limit=20',
    role: 'Public*',
    purpose: 'Returns recent OverrideResponse audit entries ordered newest-first (limit 1..200).',
  }),
  Object.freeze({
    group: 'Emergency Override',
    method: 'POST',
    path: '/api/override',
    role: 'Officer / Admin',
    purpose: 'Closes any prior active override, activates manual green hold (201), broadcasts override_updated.',
  }),
  Object.freeze({
    group: 'Emergency Override',
    method: 'DELETE',
    path: '/api/override',
    role: 'Officer / Admin',
    purpose: 'Clears active manual override, stamps ended_at, broadcasts override_updated: null.',
  }),
  Object.freeze({
    group: 'Config, Zones & Clips',
    method: 'GET',
    path: '/api/config',
    role: 'Public*',
    purpose: 'Returns active JunctionConfig (zones_json, timing_config_json, updated_at).',
  }),
  Object.freeze({
    group: 'Config, Zones & Clips',
    method: 'PUT',
    path: '/api/zones/{lane}',
    role: 'Admin Only',
    purpose: 'Validates [0.0-1.0] polygon, updates DB + ml/config/zones.json, broadcasts config_updated.',
  }),
  Object.freeze({
    group: 'Config, Zones & Clips',
    method: 'PUT',
    path: '/api/config/timing',
    role: 'Admin Only',
    purpose: 'Validates timing bounds & PCU weights, persists to PostgreSQL, broadcasts config_updated.',
  }),
  Object.freeze({
    group: 'Config, Zones & Clips',
    method: 'GET',
    path: '/api/config/clips',
    role: 'Public*',
    purpose: 'Returns file presence, size_bytes, updated_at, and snapshot_present for all 4 lane clips.',
  }),
  Object.freeze({
    group: 'Config, Zones & Clips',
    method: 'POST',
    path: '/api/config/clips/{lane}',
    role: 'Admin Only',
    purpose: 'Validates .mp4 (<= 100 MB) via OpenCV and atomically replaces <lane>.mp4 + preview <lane>.jpg.',
  }),
  Object.freeze({
    group: 'Config, Zones & Clips',
    method: 'DELETE',
    path: '/api/config/clips/{lane}',
    role: 'Admin Only',
    purpose: 'Removes a single lane MP4 clip and its stale preview JPEG under cycle_lock.',
  }),
  Object.freeze({
    group: 'Config, Zones & Clips',
    method: 'DELETE',
    path: '/api/config/clips',
    role: 'Admin Only',
    purpose: 'Clears all 4 canonical lane MP4 clips and stale JPEG snapshots under cycle_lock.',
  }),
]);

export const API_ENDPOINT_GROUPS = Object.freeze(
  [
    { id: 'auth', title: 'Auth', router: 'backend/app/routers/auth.py' },
    {
      id: 'cycles',
      title: 'Cycles, Snapshots & Health',
      router: 'backend/app/routers/cycles.py',
    },
    {
      id: 'overrides',
      title: 'Emergency Override',
      router: 'backend/app/routers/overrides.py',
    },
    {
      id: 'config',
      title: 'Config, Zones & Clips',
      router: 'backend/app/routers/zones.py · clips.py',
    },
  ].map((group) =>
    Object.freeze({
      ...group,
      endpoints: Object.freeze(
        API_ENDPOINTS.filter((ep) => ep.group === group.title)
      ),
    })
  )
);

/**
 * Exact /ws/cycles pushed event contract from backend/app/ws.py and routers.
 */
export const WS_EVENTS = Object.freeze([
  Object.freeze({
    type: 'initial_state',
    trigger: 'Immediately on WS /ws/cycles connect (short-lived async DB session)',
    payloadShape: '{ cycle, active_override, config }',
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
    clientAction: 'Locks or releases signal pods immediately & refreshes overrideHistory.',
  }),
  Object.freeze({
    type: 'config_updated',
    trigger: 'Broadcast after PUT /api/zones/{lane} or PUT /api/config/timing',
    payloadShape: 'JunctionConfigResponse',
    clientAction: 'Keeps all connected Admin calibration decks synchronized with PostgreSQL.',
  }),
]);
