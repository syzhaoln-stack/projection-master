import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { operationAtGap, extractionMotion, motionTime, motionProgress, createRecoveryHistory } from '../vice-src/mechanics.js';

const mechanism = JSON.parse(await readFile(new URL('../assets/vice-lab/assets/mechanism.json', import.meta.url), 'utf8'));
const steps = mechanism.disassembly.steps;
const byId = id => steps.find(step => step.id === id);
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-10, `${a} != ${b}`);

test('vice fixed screw drives the moving nut by 4 mm per turn and respects jaw stops', () => {
  const home = mechanism.joints.find(j => j.id === 'moving_slide').initialJawGap_m * 1000;
  const start = operationAtGap(mechanism, home);
  const closed = operationAtGap(mechanism, home - 4);
  const restored = operationAtGap(mechanism, home);
  close(start.delta, 0);
  close(closed.delta, -0.004);
  close(closed.turns, 1);
  close(restored.angle, start.angle);
  close(operationAtGap(mechanism, -4).gap, 0);
  close(operationAtGap(mechanism, 60).gap, .055);
  assert.ok(mechanism.groups.movingSlide.includes('square_nut_01'));
  assert.ok(!mechanism.groups.movingSlide.includes('lead_screw_01'));
});

test('right-hand fasteners rotate anticlockwise from their head side while being removed', () => {
  for (const step of steps.filter(step => step.motion === 'helicalThenLinear')) {
    const progressForOneTurn = step.pitch_m / step.threadedTravel_m * .46;
    const motion = extractionMotion(step, progressForOneTurn);
    close(motion.distance, step.pitch_m);
    close(motion.angle, Math.PI * 2);
  }
});

test('lead screw retreats through its narrow end after disengaging the nut thread', () => {
  const step = byId('withdraw_lead_screw');
  assert.deepEqual(step.axisWorld, [0, 0, -1]);
  assert.equal(step.motion, 'helicalThenLinear');
  // Actual GLB: full thread front = -21 mm; nut rear = -75.657563 mm.
  assert.ok(step.threadedTravel_m >= .054657563);
  const threadExit = extractionMotion(step, .46);
  close(threadExit.offset[2], -.058);
  const fullyOut = extractionMotion(step, 1);
  close(fullyOut.offset[2], -.22);
  close(fullyOut.angle, threadExit.angle);
  for (const prerequisite of ['remove_pin', 'remove_ring', 'remove_front_washer']) {
    assert.ok(steps.indexOf(byId(prerequisite)) < steps.indexOf(step));
  }
  assert.ok(steps.indexOf(step) < steps.indexOf(byId('remove_rear_washer')));
  assert.ok(steps.indexOf(step) < steps.indexOf(byId('drop_square_nut')));
});

test('jaw screws and plates clear their connection before rising outside the opposed jaw', () => {
  for (const id of ['remove_moving_jaw_screw_left', 'remove_moving_jaw_screw_right', 'remove_moving_jaw_plate', 'remove_fixed_jaw_plate']) {
    const step = byId(id);
    const end = extractionMotion(step, 1);
    close(Math.abs(end.offset[2]), step.clearanceDistance_m);
    close(end.offset[1], step.totalDistance_m - step.clearanceDistance_m);
    assert.ok(Math.abs(end.offset[2]) < .0393424367949351, 'path turns before reaching the opposed jaw');
    if (step.threadedTravel_m) assert.ok(step.clearanceDistance_m > step.threadedTravel_m);
    for (const p of [0, .1, .46, .7, 1]) {
      close(motionProgress(step, motionTime(step, p)), p);
    }
  }
});

test('reverse installation follows the exact removal path without cumulative drift', () => {
  for (const step of steps) {
    const forward = [0, .15, .46, .75, 1].map(p => extractionMotion(step, p));
    const backward = [1, .75, .46, .15, 0].map(p => extractionMotion(step, p)).reverse();
    assert.deepEqual(forward, backward);
    assert.deepEqual(forward[0].offset, [0, 0, 0].map((v, i) => v * step.axisWorld[i]));
    close(forward[0].angle, 0);
  }
});

test('recovery history restores partial, removed and exploded states by value', () => {
  const history = createRecoveryHistory();
  const snapshot = { progress: [['lead_screw_01', .37]], seated: [], explode: 50, selectedId: 'lead_screw_01', isolated: false };
  history.push(snapshot);
  snapshot.progress[0][1] = 1;
  history.push(snapshot);
  assert.equal(history.pop().progress[0][1], 1);
  assert.equal(history.pop().progress[0][1], .37);
  assert.equal(history.size, 0);
  assert.equal(history.pop(), null);
});
