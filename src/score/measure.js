// The measuring part, in plain code. It works on arrays, so the same file runs in the browser and in tests.
// Colour difference is CIEDE2000. As a rule of thumb, 1 is just visible side by side and 10 is plain at a glance.

export function rgbToLab(r, g, b) {
  const f = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const R = f(r), G = f(g), B = f(b);
  const t = (v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
  const x = t((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047), y = t(0.2126 * R + 0.7152 * G + 0.0722 * B), z = t((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

// kL = 2 is the setting the textile trade uses: light and shade on cloth count for less than its hue.
export function de2000([L1, a1, b1], [L2, a2, b2], kL = 1) {
  const rad = Math.PI / 180, C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2), Cm = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(Cm ** 7 / (Cm ** 7 + 25 ** 7))), A1 = a1 * (1 + G), A2 = a2 * (1 + G);
  const c1 = Math.hypot(A1, b1), c2 = Math.hypot(A2, b2);
  const hue = (a, b) => (a === 0 && b === 0 ? 0 : (Math.atan2(b, a) / rad + 360) % 360);
  const h1 = hue(A1, b1), h2 = hue(A2, b2), dL = L2 - L1, dC = c2 - c1;
  let dh = c1 * c2 === 0 ? 0 : h2 - h1; if (dh > 180) dh -= 360; if (dh < -180) dh += 360;
  const dH = 2 * Math.sqrt(c1 * c2) * Math.sin((dh / 2) * rad), Lm = (L1 + L2) / 2, cm = (c1 + c2) / 2;
  let hm = h1 + h2; if (c1 * c2 !== 0) { if (Math.abs(h1 - h2) <= 180) hm /= 2; else hm = hm < 360 ? (hm + 360) / 2 : (hm - 360) / 2; }
  const T = 1 - 0.17 * Math.cos((hm - 30) * rad) + 0.24 * Math.cos(2 * hm * rad) + 0.32 * Math.cos((3 * hm + 6) * rad) - 0.2 * Math.cos((4 * hm - 63) * rad);
  const SL = 1 + (0.015 * (Lm - 50) ** 2) / Math.sqrt(20 + (Lm - 50) ** 2), SC = 1 + 0.045 * cm, SH = 1 + 0.015 * cm * T;
  const RT = -2 * Math.sqrt(cm ** 7 / (cm ** 7 + 25 ** 7)) * Math.sin(60 * Math.exp(-(((hm - 275) / 25) ** 2)) * rad);
  return Math.sqrt((dL / (kL * SL)) ** 2 + (dC / SC) ** 2 + (dH / SH) ** 2 + RT * (dC / SC) * (dH / SH));
}

// Canvas pixels to Lab, softened by a 3 pixel box so that JPEG noise does not count.
export function labOf({ data, width: w, height: h }) {
  const raw = new Float32Array(w * h * 3);
  for (let i = 0; i < w * h; i++) { const c = rgbToLab(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]); raw[i * 3] = c[0]; raw[i * 3 + 1] = c[1]; raw[i * 3 + 2] = c[2]; }
  const out = new Float32Array(raw.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++) {
    let s = 0, n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h) { s += raw[(Y * w + X) * 3 + k]; n++; } }
    out[(y * w + x) * 3 + k] = s / n;
  }
  return { lab: out, w, h };
}

const at = (p, i) => [p.lab[i * 3], p.lab[i * 3 + 1], p.lab[i * 3 + 2]];

// 1 where the picture changed: no pixel within `nudge` pixels of the same place is within `limit`.
// The nudge forgives a picture that was redrawn a hair to one side.
export function changedMap(before, after, { nudge = 2, limit = 10 } = {}) {
  const { w, h } = before, out = new Uint8Array(w * h), steps = [];
  for (let dy = -nudge; dy <= nudge; dy++) for (let dx = -nudge; dx <= nudge; dx++) steps.push([dx, dy]);
  steps.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, c = at(before, i); let same = false;
    for (const [dx, dy] of steps) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; if (de2000(c, at(after, Y * w + X)) <= limit) { same = true; break; } }
    out[i] = same ? 0 : 1;
  }
  return out;
}

export function grow(mask, w, h, r) {
  const a = new Uint8Array(w * h), b = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x]) for (let X = Math.max(0, x - r); X <= Math.min(w - 1, x + r); X++) a[y * w + X] = 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (a[y * w + x]) for (let Y = Math.max(0, y - r); Y <= Math.min(h - 1, y + r); Y++) b[Y * w + x] = 1;
  return b;
}

// Share of the region that changed, in percent, and how many pixels the region has.
export function share(changed, region) {
  let n = 0, c = 0;
  for (let i = 0; i < region.length; i++) if (region[i]) { n++; c += changed[i]; }
  return { percent: n ? (100 * c) / n : 0, pixels: n };
}

export function polygonMask(points, w, h) {
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let inside = false; const px = (x + 0.5) / w, py = (y + 0.5) / h;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) { const [xi, yi] = points[i], [xj, yj] = points[j]; if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside; }
    if (inside) out[y * w + x] = 1;
  }
  return out;
}

// What a piece of cloth looks like: its average colour, and the mix of colours in it.
// The mix is counted around the average, so a warmer lamp shifts the colour score but not the print score.
const BIN = [18, 9, 9], SIDE = 25, HALF = 12; // light counts half, as in the colour score: folds and shadows are not print
export function swatch({ lab }, mask) {
  const mean = [0, 0, 0]; let n = 0;
  for (let i = 0; i < mask.length; i++) if (mask[i]) { n++; for (let k = 0; k < 3; k++) mean[k] += lab[i * 3 + k]; }
  for (let k = 0; k < 3; k++) mean[k] /= n || 1;
  const mix = new Map();
  for (let i = 0; i < mask.length; i++) if (mask[i]) {
    const p = [0, 1, 2].map((k) => Math.max(0, Math.min(SIDE - 1.001, (lab[i * 3 + k] - mean[k]) / BIN[k] + HALF))), f = p.map(Math.floor);
    for (let c = 0; c < 8; c++) { let w = 1, id = 0; for (let k = 0; k < 3; k++) { const up = (c >> k) & 1, t = p[k] - f[k]; w *= up ? t : 1 - t; id = id * SIDE + f[k] + up; } if (w) mix.set(id, (mix.get(id) ?? 0) + w / n); }
  }
  return { mean, mix, pixels: n };
}
export function compareCloth(a, b) {
  let same = 0; for (const [id, v] of a.mix) same += Math.min(v, b.mix.get(id) ?? 0);
  return { colour: de2000(a.mean, b.mean, 2), print: 100 * same };
}

function patches(mask, w, h) {
  const seen = new Int32Array(w * h), size = [0]; let n = 0;
  for (let s = 0; s < mask.length; s++) if (mask[s] && !seen[s]) {
    const todo = [s]; seen[s] = ++n; let c = 0;
    while (todo.length) { const i = todo.pop(), x = i % w; c++; for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < mask.length && mask[j] && !seen[j]) { seen[j] = n; todo.push(j); } }
    size.push(c);
  }
  return { seen, size };
}
// Only the largest joined-up patch of a mask, or every patch of at least `least` pixels.
export function biggest(mask, w, h) { const { seen, size } = patches(mask, w, h), best = size.indexOf(Math.max(...size)); return Uint8Array.from(mask, (v, i) => (v && seen[i] === best ? 1 : 0)); }
export function bigPatches(mask, w, h, least) { const { seen, size } = patches(mask, w, h); return Uint8Array.from(mask, (v, i) => (v && size[seen[i]] >= least ? 1 : 0)); }

// The clothes she came in: a light T-shirt and dark trousers. When a new shirt is tucked in, or a coat throws a shadow,
// those show in places that changed without being the new garment. This tells them apart by hue, light and shade.
export function ownClothes(before, pose, w, h) {
  const spot = (a, b, t) => { const [p, q] = [a, b].map((ids) => ids.reduce((s, n) => [s[0] + pose[n].x / ids.length, s[1] + pose[n].y / ids.length], [0, 0])); const cx = Math.round((p[0] + (q[0] - p[0]) * t) * w), cy = Math.round((p[1] + (q[1] - p[1]) * t) * h), s = [0, 0, 0]; let n = 0;
    for (let y = cy - 8; y <= cy + 8; y++) for (let x = cx - 8; x <= cx + 8; x++) { n++; for (let k = 0; k < 3; k++) s[k] += before.lab[(y * w + x) * 3 + k]; } return s.map((v) => v / n); };
  const shirt = spot([11, 12], [23, 24], 0.45), trousers = spot([23], [25], 0.6);
  return (p, i) => { const l = p.lab[i * 3], near = (c) => Math.hypot(p.lab[i * 3 + 1] - c[1], p.lab[i * 3 + 2] - c[2]);
    return (near(shirt) < 5 && l > shirt[0] - 40 && l < shirt[0] + 8) || (near(trousers) < 7 && Math.abs(l - trousers[0]) < 12); };
}
