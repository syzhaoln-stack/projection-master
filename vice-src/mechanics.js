const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function operationAtGap(mechanism, gapMm) {
  const joint = mechanism.joints.find(item => item.id === 'moving_slide');
  const coupling = mechanism.joints.find(item => item.id === 'lead_screw_coupling');
  const gap = clamp(gapMm / 1000, ...joint.jawGapRange_m);
  const delta = gap - joint.initialJawGap_m;
  const turns = delta / ((coupling.rotationToSlideSign ?? 1) * coupling.pitch_m_per_revolution);
  return { gap, delta, turns, angle: turns * Math.PI * 2 };
}

export function extractionMotion(step, progress, totalDistance = step.totalDistance_m) {
  const p = clamp(progress, 0, 1);
  const magnitude = Math.hypot(...step.axisWorld);
  const axis = step.axisWorld.map(value => value / magnitude);
  const withPath = (distance, angle) => {
    const axial = step.clearanceAxisWorld ? Math.min(distance, step.clearanceDistance_m) : distance;
    const offset = axis.map(value => value * axial);
    const travelAxis = step.clearanceAxisWorld && distance >= step.clearanceDistance_m
      ? step.clearanceAxisWorld : axis;
    if (step.clearanceAxisWorld && distance > axial) {
      step.clearanceAxisWorld.forEach((value, i) => { offset[i] += value * (distance - axial); });
    }
    return { axis, distance, angle, offset, travelAxis };
  };
  if (step.motion !== 'helicalThenLinear') return withPath(p * totalDistance, 0);
  const threadRatio = 0.46;
  const threadTravel = Math.min(step.threadedTravel_m, totalDistance);
  const distance = p <= threadRatio
    ? p / threadRatio * threadTravel
    : threadTravel + (p - threadRatio) / (1 - threadRatio) * (totalDistance - threadTravel);
  const angle = Math.min(distance, threadTravel) / step.pitch_m * Math.PI * 2 * (step.rotationSign ?? 1);
  return withPath(distance, angle);
}

export function createRecoveryHistory(limit = 30) {
  const entries = [];
  return {
    get size() { return entries.length; },
    push(snapshot) {
      const value = JSON.stringify(snapshot);
      if (entries.at(-1) !== value) entries.push(value);
      if (entries.length > limit) entries.shift();
    },
    pop() { const value = entries.pop(); return value ? JSON.parse(value) : null; },
    clear() { entries.length = 0; },
  };
}

// Limit the threaded phase to six revolutions/second so a short animation does
// not alias a right-hand thread into apparent reverse rotation.
export function motionTime(step, progress) {
  if (step?.motion !== 'helicalThenLinear') return progress * 0.76;
  const threadedSeconds = step.threadedTravel_m / step.pitch_m / 6;
  const freeSeconds = Math.max(0.32, (step.totalDistance_m - step.threadedTravel_m) / 0.12);
  return progress <= 0.46
    ? progress / 0.46 * threadedSeconds
    : threadedSeconds + (progress - 0.46) / 0.54 * freeSeconds;
}

export function motionProgress(step, seconds) {
  if (step?.motion !== 'helicalThenLinear') return seconds / 0.76;
  const threadedSeconds = step.threadedTravel_m / step.pitch_m / 6;
  const freeSeconds = Math.max(0.32, (step.totalDistance_m - step.threadedTravel_m) / 0.12);
  return seconds <= threadedSeconds
    ? seconds / threadedSeconds * 0.46
    : 0.46 + (seconds - threadedSeconds) / freeSeconds * 0.54;
}
