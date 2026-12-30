/**
 * Pure, deterministic descriptors and helpers for the Patch 12
 * connected zig-zag hardware pipeline on the landing page.
 */

export const FLOW_MODES = Object.freeze(['live', 'static']);

export const DEMO_PCU_WEIGHTS = Object.freeze({
  bicycle: 0.2,
  car: 1.0,
  motorcycle: 0.5,
  bus: 3.0,
  truck: 3.5,
});

export const PIPELINE_STAGES = Object.freeze([
  Object.freeze({
    id: 'cam',
    code: 'CAM-01..04',
    title: 'Vision & Waiting-Zone Ingestion',
    align: 'left',
    anchorId: 'pipeline',
    flankShape: 'optical-rail',
    inPort: 'IN-01',
    outPort: 'OUT-02',
  }),
  Object.freeze({
    id: 'pcu',
    code: 'PCU-ENG',
    title: 'Weighted Congestion Scoring',
    align: 'right',
    anchorId: null,
    flankShape: 'antenna-latch',
    inPort: 'IN-02',
    outPort: 'OUT-03',
  }),
  Object.freeze({
    id: 'sig',
    code: 'SIG-CORE',
    title: 'Adaptive Timing & Fail-Safe Clamps',
    align: 'left',
    anchorId: 'safety',
    flankShape: 'thumbwheel-chamfer',
    inPort: 'IN-03',
    outPort: 'OUT-04',
  }),
  Object.freeze({
    id: 'ops',
    code: 'OPS-DECK',
    title: 'Human Override & Audit Trail',
    align: 'right',
    anchorId: null,
    flankShape: 'heatsink-bracket',
    inPort: 'IN-04',
    outPort: 'OUT-05',
  }),
]);

export const PIPELINE_CONNECTORS = Object.freeze([
  Object.freeze({
    id: 'hero-to-cam',
    variant: 'center-to-left',
    fromPort: 'OUT-01',
    toPort: 'IN-01',
  }),
  Object.freeze({
    id: 'cam-to-pcu',
    variant: 'left-to-right',
    fromPort: 'OUT-02',
    toPort: 'IN-02',
  }),
  Object.freeze({
    id: 'pcu-to-sig',
    variant: 'right-to-left',
    fromPort: 'OUT-03',
    toPort: 'IN-03',
  }),
  Object.freeze({
    id: 'sig-to-ops',
    variant: 'left-to-right',
    fromPort: 'OUT-04',
    toPort: 'IN-04',
  }),
  Object.freeze({
    id: 'ops-to-bus',
    variant: 'right-to-center',
    fromPort: 'OUT-05',
    toPort: 'IN-BUS',
  }),
]);

/**
 * Toggle fluid conduit bubble animation between 'live' and 'static'.
 * Unknown or invalid inputs safely default back to 'live'.
 */
export function toggleFlowMode(currentMode) {
  return currentMode === 'live' ? 'static' : 'live';
}
