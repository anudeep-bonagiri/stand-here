import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LM, LIMITS, checkOnePerson, checkFrame, checkArms, measureLight, checkLight,
  runGate, createShutter, shrinkSize,
} from '../src/gate/checks.js';

// A person standing straight, facing the camera, arms at the sides.
// These are hand-built points for unit tests only, not model output.
function standing(overrides = {}) {
  const pose = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.99 }));
  const set = (name, x, y, visibility = 0.99) => { pose[LM[name]] = { x, y, visibility }; };
  set('leftShoulder', 0.60, 0.25); set('rightShoulder', 0.40, 0.25);
  set('leftElbow', 0.66, 0.40); set('rightElbow', 0.34, 0.40);
  set('leftWrist', 0.68, 0.55); set('rightWrist', 0.32, 0.55);
  set('leftHip', 0.57, 0.55); set('rightHip', 0.43, 0.55);
  set('leftKnee', 0.57, 0.74); set('rightKnee', 0.43, 0.74);
  set('leftAnkle', 0.57, 0.92); set('rightAnkle', 0.43, 0.92);
  for (const [name, p] of Object.entries(overrides)) pose[LM[name]] = { ...pose[LM[name]], ...p };
  return pose;
}
const evenLight = { mean: 130, leftMean: 128, rightMean: 132 };

test('one person passes, none or two fail with the reason', () => {
  assert.equal(checkOnePerson([standing()]).ok, true);
  assert.equal(checkOnePerson([]).say, 'Step into the frame');
  assert.equal(checkOnePerson([standing(), standing()]).say, 'Only one person in the frame');
});

test('a top needs shoulders and hips only', () => {
  const cutAtKnees = standing({ leftAnkle: { y: 1.1 }, rightAnkle: { y: 1.1 }, leftKnee: { visibility: 0.1 } });
  assert.equal(checkFrame(cutAtKnees, 'top').ok, true);
});

test('trousers and long pieces need ankles in frame', () => {
  const cut = standing({ leftAnkle: { y: 1.05 }, rightAnkle: { y: 1.05 } });
  for (const kind of ['trousers', 'long']) {
    const r = checkFrame(cut, kind);
    assert.equal(r.ok, false);
    assert.equal(r.say, 'Step back so your ankles show');
  }
  assert.equal(checkFrame(standing(), 'long').ok, true);
});

test('a covered hip fails the frame check', () => {
  const r = checkFrame(standing({ leftHip: { visibility: 0.2 } }), 'top');
  assert.deepEqual(r.missing, ['hips']);
});

test('a point on the frame edge counts as cut off', () => {
  assert.equal(checkFrame(standing({ leftShoulder: { y: 0.01 } }), 'top').say, 'Show your shoulders');
});

test('unknown garment kind throws', () => {
  assert.throws(() => checkFrame(standing(), 'hat'));
});

test('arms at the sides pass', () => {
  assert.equal(checkArms(standing()).ok, true);
});

test('crossed arms fail with "Uncross your arms"', () => {
  const crossed = standing({ leftWrist: { x: 0.46, y: 0.40 }, rightWrist: { x: 0.54, y: 0.40 } });
  assert.deepEqual(checkArms(crossed), { ok: false, say: 'Uncross your arms' });
});

test('one hand on the body fails with its own words', () => {
  const r = checkArms(standing({ rightWrist: { x: 0.5, y: 0.45 } }));
  assert.equal(r.say, 'Move your hand off your body');
});

test('hands raised above the shoulders pass', () => {
  assert.equal(checkArms(standing({ leftWrist: { x: 0.5, y: 0.1 } })).ok, true);
});

test('measureLight reads mean and left and right halves from RGBA bytes', () => {
  const w = 8, h = 4;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = x < w / 2 ? 200 : 40;
    data.set([v, v, v, 255], (y * w + x) * 4);
  }
  const light = measureLight(data, w, h, 1);
  assert.ok(Math.abs(light.leftMean - 200) < 0.01);
  assert.ok(Math.abs(light.rightMean - 40) < 0.01);
  assert.ok(Math.abs(light.mean - 120) < 0.01);
});

test('light: dark, washed out and uneven each fail', () => {
  assert.equal(checkLight(evenLight).ok, true);
  assert.match(checkLight({ mean: 30, leftMean: 30, rightMean: 30 }).say, /Too dark/);
  assert.match(checkLight({ mean: 240, leftMean: 240, rightMean: 240 }).say, /Too bright/);
  assert.match(checkLight({ mean: 120, leftMean: 200, rightMean: 40 }).say, /uneven/);
});

test('runGate reports the first failure in order', () => {
  const crossedAndDark = {
    poses: [standing({ leftWrist: { x: 0.46, y: 0.40 }, rightWrist: { x: 0.54, y: 0.40 } })],
    light: { mean: 20, leftMean: 20, rightMean: 20 },
    kind: 'top',
  };
  const r = runGate(crossedAndDark);
  assert.equal(r.ok, false);
  assert.equal(r.failed, 'arms');
  assert.equal(r.say, 'Uncross your arms');
  assert.equal(r.results.light.ok, false);
});

test('runGate is green for one person, in frame, arms clear, even light', () => {
  const r = runGate({ poses: [standing()], light: evenLight, kind: 'long' });
  assert.deepEqual([r.ok, r.failed, r.say], [true, null, 'Hold still']);
});

test('runGate with two people skips the body checks', () => {
  const r = runGate({ poses: [standing(), standing()], light: evenLight, kind: 'top' });
  assert.equal(r.failed, 'onePerson');
  assert.equal(r.results.arms, undefined);
});

test('shutter fires once after the hold, and a red frame restarts the hold', () => {
  const s = createShutter();
  assert.equal(s.update(true, 0), false);
  assert.equal(s.update(true, 500), false);
  assert.equal(s.update(false, 600), false);
  assert.equal(s.progress(600), 0);
  assert.equal(s.update(true, 700), false);
  assert.equal(s.update(true, 700 + LIMITS.holdMs - 1), false);
  assert.equal(s.update(true, 700 + LIMITS.holdMs), true);
  assert.equal(s.update(true, 5000), false);
  s.reset();
  assert.equal(s.update(true, 6000), false);
});

test('shrinkSize caps the long side at 1600 and never enlarges', () => {
  assert.deepEqual(shrinkSize(3024, 4032), { width: 1200, height: 1600 });
  assert.deepEqual(shrinkSize(4032, 3024), { width: 1600, height: 1200 });
  assert.deepEqual(shrinkSize(720, 1280), { width: 720, height: 1280 });
});
