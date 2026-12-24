// The gate: pure functions over pose landmarks and camera pixels.
// No camera, no network and no model in this file, so it can be tested in Node.
//
// Landmarks are MediaPipe PoseLandmarker output: 33 points per person,
// each { x, y, visibility } with x and y from 0 to 1 across the frame.
//
// Every threshold below is a starting value. None has been tested against
// Clothsy yet. The 20-credit test decides which checks stay and at what value.

export const LM = {
  leftShoulder: 11, rightShoulder: 12,
  leftElbow: 13, rightElbow: 14,
  leftWrist: 15, rightWrist: 16,
  leftHip: 23, rightHip: 24,
  leftKnee: 25, rightKnee: 26,
  leftAnkle: 27, rightAnkle: 28,
};

export const LIMITS = {
  visible: 0.6,      // a point counts as seen at or above this visibility
  edge: 0.02,        // a point this close to the frame edge counts as cut off
  armInset: 0.15,    // how far inside the torso a wrist must be to count as across it
  dark: 60,          // mean brightness (0 to 255) below this is too dark
  bright: 215,       // above this is washed out
  uneven: 55,        // left half against right half brightness gap
  holdMs: 900,       // all checks must stay green this long before the shutter fires
};

// Which body points each kind of garment needs in frame.
// A long piece needs ankles: a tester found long garments came out short.
export const NEEDS = {
  top: ['leftShoulder', 'rightShoulder', 'leftHip', 'rightHip'],
  trousers: ['leftHip', 'rightHip', 'leftKnee', 'rightKnee', 'leftAnkle', 'rightAnkle'],
  long: ['leftShoulder', 'rightShoulder', 'leftHip', 'rightHip', 'leftKnee', 'rightKnee', 'leftAnkle', 'rightAnkle'],
};

const PART_WORDS = {
  leftShoulder: 'shoulders', rightShoulder: 'shoulders',
  leftHip: 'hips', rightHip: 'hips',
  leftKnee: 'knees', rightKnee: 'knees',
  leftAnkle: 'ankles', rightAnkle: 'ankles',
};

function seen(p, limits) {
  return !!p && (p.visibility ?? 0) >= limits.visible &&
    p.x >= limits.edge && p.x <= 1 - limits.edge &&
    p.y >= limits.edge && p.y <= 1 - limits.edge;
}

// Exactly one person. Clothsy rejects anything else after the upload
// (PERSON_PHOTO_REJECTED), so this is caught on the phone first.
export function checkOnePerson(poses) {
  const n = poses.length;
  if (n === 1) return { ok: true };
  return { ok: false, say: n === 0 ? 'Step into the frame' : 'Only one person in the frame' };
}

// The part of the body this garment covers is in frame.
export function checkFrame(pose, kind, limits = LIMITS) {
  const needs = NEEDS[kind];
  if (!needs) throw new Error(`unknown garment kind: ${kind}`);
  const missing = [];
  for (const name of needs) {
    if (!seen(pose[LM[name]], limits) && !missing.includes(PART_WORDS[name])) {
      missing.push(PART_WORDS[name]);
    }
  }
  if (missing.length === 0) return { ok: true };
  const lowest = missing[missing.length - 1];
  const say = lowest === 'shoulders'
    ? 'Show your shoulders'
    : `Step back so your ${lowest} show`;
  return { ok: false, say, missing };
}

// Arms clear of the torso. A wrist counts as across the body when it sits
// between the shoulders and the hips and well inside the torso's width.
// A hidden wrist while the elbow is seen also fails: it is behind or folded in.
export function checkArms(pose, limits = LIMITS) {
  const ls = pose[LM.leftShoulder], rs = pose[LM.rightShoulder];
  const lh = pose[LM.leftHip], rh = pose[LM.rightHip];
  if (![ls, rs, lh, rh].every(Boolean)) return { ok: false, say: 'Step into the frame' };
  const left = Math.min(ls.x, rs.x, lh.x, rh.x);
  const right = Math.max(ls.x, rs.x, lh.x, rh.x);
  const top = Math.min(ls.y, rs.y);
  const bottom = Math.max(lh.y, rh.y);
  const inset = (right - left) * limits.armInset;
  const across = [];
  for (const side of ['left', 'right']) {
    const w = pose[LM[`${side}Wrist`]];
    if (!w) continue;
    const inside = w.x > left + inset && w.x < right - inset && w.y > top && w.y < bottom;
    if (inside) across.push(side);
  }
  if (across.length === 2) return { ok: false, say: 'Uncross your arms' };
  if (across.length === 1) return { ok: false, say: 'Move your hand off your body' };
  return { ok: true };
}

// Brightness from camera pixels. `data` is RGBA bytes (canvas ImageData.data).
// Samples every `step` pixels to stay cheap on a phone.
export function measureLight(data, width, height, step = 4) {
  let l = 0, r = 0, nl = 0, nr = 0;
  const half = width / 2;
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const i = (y * width + x) * 4;
      const luma = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      if (x < half) { l += luma; nl++; } else { r += luma; nr++; }
    }
  }
  const leftMean = nl ? l / nl : 0;
  const rightMean = nr ? r / nr : 0;
  return { mean: (l + r) / Math.max(1, nl + nr), leftMean, rightMean };
}

export function checkLight(light, limits = LIMITS) {
  if (light.mean < limits.dark) return { ok: false, say: 'Too dark. Face a window or a lamp' };
  if (light.mean > limits.bright) return { ok: false, say: 'Too bright. Turn away from the light' };
  if (Math.abs(light.leftMean - light.rightMean) > limits.uneven) {
    return { ok: false, say: 'Light is uneven. Turn to face the light' };
  }
  return { ok: true };
}

// Run every check in order and return the first thing to tell the shopper.
// Order matters: the outline shows one instruction at a time.
export function runGate({ poses, light, kind }, limits = LIMITS) {
  const results = {};
  results.onePerson = checkOnePerson(poses);
  if (results.onePerson.ok) {
    results.frame = checkFrame(poses[0], kind, limits);
    results.arms = checkArms(poses[0], limits);
  }
  results.light = checkLight(light, limits);
  const order = ['onePerson', 'frame', 'arms', 'light'];
  const failed = order.find((k) => results[k] && !results[k].ok);
  return {
    ok: !failed,
    failed: failed ?? null,
    say: failed ? results[failed].say : 'Hold still',
    results,
  };
}

// The auto shutter. Fires once, after the gate has stayed green for holdMs.
// Feed it every frame; it returns true on the one frame the shutter fires.
export function createShutter(limits = LIMITS) {
  let greenSince = null;
  let fired = false;
  return {
    update(ok, nowMs) {
      if (fired) return false;
      if (!ok) { greenSince = null; return false; }
      if (greenSince === null) greenSince = nowMs;
      if (nowMs - greenSince >= limits.holdMs) { fired = true; return true; }
      return false;
    },
    progress(nowMs) {
      if (fired) return 1;
      if (greenSince === null) return 0;
      return Math.min(1, (nowMs - greenSince) / limits.holdMs);
    },
    reset() { greenSince = null; fired = false; },
  };
}

// Size to shrink a photo to before upload. Clothsy takes up to 4 MB and its
// docs say about 1600 px on the long side keeps photos well under that.
export function shrinkSize(width, height, longSide = 1600) {
  const scale = Math.min(1, longSide / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}
