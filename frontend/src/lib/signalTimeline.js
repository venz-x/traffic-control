import { LANES, VEHICLE_LABELS } from '../constants/traffic';

/**
 * Compute live 4-way signal states and countdowns for a given elapsed offset.
 *
 * When activeOverride?.active is true, locks the overridden lane to green
 * and holds all other lanes at red.
 */
export function computeSignalState(cycle, activeOverride, elapsedSeconds = 0) {
  if (activeOverride && activeOverride.active && LANES.includes(activeOverride.lane)) {
    const laneStates = {};
    for (const lane of LANES) {
      laneStates[lane] = lane === activeOverride.lane ? 'green' : 'red';
    }
    return {
      mode: 'override',
      activeLane: activeOverride.lane,
      phase: 'green',
      phaseRemaining: null,
      lanePhaseRemaining: null,
      cycleElapsed: 0,
      cycleSeconds: cycle?.cycle_seconds ?? 300,
      cycleProgress: 1,
      laneStates,
    };
  }

  if (!cycle || !cycle.lanes || !Array.isArray(cycle.priority_order) || cycle.priority_order.length === 0) {
    const laneStates = {};
    for (const lane of LANES) {
      laneStates[lane] = 'off';
    }
    return {
      mode: 'idle',
      activeLane: null,
      phase: 'idle',
      phaseRemaining: 0,
      lanePhaseRemaining: 0,
      cycleElapsed: 0,
      cycleSeconds: cycle?.cycle_seconds ?? 300,
      cycleProgress: 0,
      laneStates,
    };
  }

  const cycleSeconds = Math.max(1, Number(cycle.cycle_seconds) || 300);
  const yellowS = Math.max(0, Number(cycle.yellow_s) || 0);
  const allRedS = Math.max(0, Number(cycle.all_red_s) || 0);
  const safeElapsed = Math.max(0, Number(elapsedSeconds) || 0);
  const cycleElapsed = ((safeElapsed % cycleSeconds) + cycleSeconds) % cycleSeconds;

  let cursor = 0;
  let activeLane = cycle.priority_order[0];
  let phase = 'green';
  let phaseRemaining = 0;
  let lanePhaseRemaining = 0;

  for (const lane of cycle.priority_order) {
    const laneData = cycle.lanes[lane];
    if (!laneData) continue;
    const greenS = Math.max(0, Number(laneData.green_s) || 0);
    const phaseTotal = greenS + yellowS + allRedS;

    if (cycleElapsed < cursor + phaseTotal) {
      const offset = cycleElapsed - cursor;
      activeLane = lane;
      lanePhaseRemaining = Math.max(1, Math.ceil(phaseTotal - offset));

      if (offset < greenS) {
        phase = 'green';
        phaseRemaining = Math.max(1, Math.ceil(greenS - offset));
      } else if (offset < greenS + yellowS) {
        phase = 'yellow';
        phaseRemaining = Math.max(1, Math.ceil(greenS + yellowS - offset));
      } else {
        phase = 'all_red';
        phaseRemaining = Math.max(1, Math.ceil(phaseTotal - offset));
      }
      break;
    }
    cursor += phaseTotal;
  }

  const laneStates = {};
  for (const lane of LANES) {
    if (phase === 'all_red') {
      laneStates[lane] = 'red';
    } else if (lane === activeLane) {
      laneStates[lane] = phase === 'yellow' ? 'yellow' : 'green';
    } else {
      laneStates[lane] = 'red';
    }
  }

  return {
    mode: 'auto',
    activeLane,
    phase,
    phaseRemaining,
    lanePhaseRemaining,
    cycleElapsed,
    cycleSeconds,
    cycleProgress: Math.min(1, cycleElapsed / cycleSeconds),
    laneStates,
  };
}

/**
 * Live Section 5 green-pool & bounds calculation for the Admin Timing Form.
 */
export function computeGreenPoolPreview(timing) {
  const cycleSeconds = Number(timing?.cycle_seconds);
  const yellowS = Number(timing?.yellow_s);
  const allRedS = Number(timing?.all_red_s);
  const minGreenS = Number(timing?.min_green_s);
  const maxGreenS = Number(timing?.max_green_s);

  const intsValid =
    Number.isInteger(cycleSeconds) &&
    Number.isInteger(yellowS) &&
    Number.isInteger(allRedS) &&
    Number.isInteger(minGreenS) &&
    Number.isInteger(maxGreenS) &&
    cycleSeconds > 0 &&
    yellowS >= 0 &&
    allRedS >= 0 &&
    minGreenS >= 0 &&
    minGreenS <= maxGreenS;

  const clearanceTotal = intsValid ? LANES.length * (yellowS + allRedS) : NaN;
  const greenPool = intsValid ? cycleSeconds - clearanceTotal : NaN;
  const minRequired = intsValid ? LANES.length * minGreenS : NaN;
  const maxAllowed = intsValid ? LANES.length * maxGreenS : NaN;

  const isValid =
    intsValid &&
    greenPool >= minRequired &&
    greenPool <= maxAllowed;

  return {
    clearanceTotal,
    greenPool,
    minRequired,
    maxAllowed,
    isValid,
  };
}

export function sumVehicleCounts(vehicleCounts) {
  if (!vehicleCounts) return 0;
  return VEHICLE_LABELS.reduce((sum, label) => sum + (Number(vehicleCounts[label]) || 0), 0);
}

export function sumCyclePcu(cycle) {
  if (!cycle?.lanes) return 0;
  const total = LANES.reduce((sum, lane) => sum + (Number(cycle.lanes[lane]?.pcu_score) || 0), 0);
  return Math.round(total * 100) / 100;
}

export function formatTimestamp(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleString(undefined, {
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}
