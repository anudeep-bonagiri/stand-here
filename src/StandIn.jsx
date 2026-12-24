import { useEffect, useRef, useState } from 'react';
import { LM, runGate, createShutter } from './gate/checks.js';

// The stand-in: a nine-heads croquis block figure on the tape mark.
// It acts out the one instruction the gate is giving.
// Before the camera is on, the real gate (src/gate/checks.js) reads the
// joints of this drawing and the words beside it are the gate's own answer.

const W = 300, H = 400;      // the drawing is one 3:4 camera frame
const HEAD = 38, TOP = 26;   // nine heads of 38 fit with room above and below

// Joints in head units. x is from the centre line, y from the top of the head.
const BASE = {
  s: 1, dx: 0, turn: 1,
  lEx: -1.02, lEy: 3.1, lWx: -1.16, lWy: 4.5,
  rEx: 1.02, rEy: 3.1, rWx: 1.16, rWy: 4.5,
};
const POSES = {
  square: BASE,
  crossed: { ...BASE, lEx: -0.98, lEy: 3.05, lWx: 0.34, lWy: 2.72, rEx: 0.98, rEy: 3.15, rWx: -0.34, rWy: 2.95 },
  close: { ...BASE, s: 1.42 },
  turned: { ...BASE, turn: 0.52, dx: 10 },
  away: { ...BASE, dx: -104 },
};

// Each act runs from one pose to another, then starts again.
const ACTS = {
  arms: ['crossed', 'square'],
  frame: ['close', 'square'],
  light: ['square', 'turned'],
  step: ['away', 'square'],
  two: ['square', 'square'],
  ok: ['square', 'square'],
};

const HOLD = 0.9, MOVE = 1.1, REST = 2.4;
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const mix = (a, b, t) => Object.fromEntries(Object.keys(a).map((k) => [k, a[k] + (b[k] - a[k]) * t]));

function points(p) {
  const X = (x) => W / 2 + p.dx + x * p.turn * HEAD * p.s;
  const Y = (y) => TOP + y * HEAD * p.s;
  const at = (x, y) => [X(x), Y(y)];
  const hand = (ex, ey, wx, wy) => at(wx + (wx - ex) * 0.28, wy + (wy - ey) * 0.28);
  return {
    X, Y,
    lS: at(-0.8, 1.5), rS: at(0.8, 1.5), lWaist: at(-0.46, 3.1), rWaist: at(0.46, 3.1),
    lHip: at(-0.68, 4.15), rHip: at(0.68, 4.15), lLeg: at(-0.42, 4.15), rLeg: at(0.42, 4.15),
    lK: at(-0.4, 6.3), rK: at(0.4, 6.3), lA: at(-0.32, 8.5), rA: at(0.32, 8.5),
    lT: at(-0.52, 9), rT: at(0.52, 9),
    lE: at(p.lEx, p.lEy), rE: at(p.rEx, p.rEy), lW: at(p.lWx, p.lWy), rW: at(p.rWx, p.rWy),
    lH: hand(p.lEx, p.lEy, p.lWx, p.lWy), rH: hand(p.rEx, p.rEy, p.rWx, p.rWy),
  };
}

// The same joints in the shape the gate takes: 33 points, 0 to 1 across the frame.
function landmarks(pt) {
  const pose = new Array(33).fill(null);
  const set = (name, [x, y]) => { pose[LM[name]] = { x: x / W, y: y / H, visibility: 1 }; };
  set('leftShoulder', pt.lS); set('rightShoulder', pt.rS);
  set('leftElbow', pt.lE); set('rightElbow', pt.rE);
  set('leftWrist', pt.lW); set('rightWrist', pt.rW);
  set('leftHip', pt.lHip); set('rightHip', pt.rHip);
  set('leftKnee', pt.lK); set('rightKnee', pt.rK);
  set('leftAnkle', pt.lA); set('rightAnkle', pt.rA);
  return pose;
}

// The drawing has no pixels to measure, so the light check gets a flat mid grey.
const FLAT_LIGHT = { mean: 128, leftMean: 128, rightMean: 128 };
const readGate = (p, kind) => runGate({ poses: [landmarks(points(p))], light: FLAT_LIGHT, kind });

const line = (...ps) => ps.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(' ');

function Figure({ p, className }) {
  const pt = points(p);
  const r = HEAD * p.s;
  return (
    <g className={className}>
      <line className="centre" x1={pt.X(0)} y1={pt.Y(0)} x2={pt.X(0)} y2={pt.Y(9)} />
      <ellipse cx={pt.X(0)} cy={pt.Y(0.5)} rx={r * 0.34 * (0.6 + 0.4 * p.turn)} ry={r * 0.5} />
      <path d={`${line([pt.X(0), pt.Y(1)], [pt.X(0), pt.Y(1.5)])} ${line(pt.lS, pt.rS, pt.rWaist, pt.rHip, pt.lHip, pt.lWaist)} Z ${line(pt.lWaist, pt.rWaist)}`} />
      <path d={`${line(pt.lLeg, pt.lK, pt.lA, pt.lT)} ${line(pt.rLeg, pt.rK, pt.rA, pt.rT)}`} />
      <path d={`${line(pt.lS, pt.lE, pt.lW, pt.lH)} ${line(pt.rS, pt.rE, pt.rW, pt.rH)}`} />
      {[pt.lE, pt.rE, pt.lK, pt.rK].map((q, i) => <circle key={i} className="joint" cx={q[0]} cy={q[1]} r={r * 0.075} />)}
    </g>
  );
}

// Spike tape: toes on the bar, the stem between the feet.
function Tape({ s }) {
  const floor = TOP + 9 * HEAD * s, w = 2.3 * HEAD * s, t = 8 * s;
  return (
    <g className="tape">
      <rect x={W / 2 - t / 2} y={floor - 0.62 * HEAD * s} width={t} height={0.62 * HEAD * s + 3} />
      <rect x={W / 2 - w / 2} y={floor + 3} width={w} height={t} />
    </g>
  );
}

function actFor(gate) {
  if (!gate) return 'step';
  if (gate.ok) return 'ok';
  if (gate.failed === 'onePerson') return gate.say.startsWith('Only') ? 'two' : 'step';
  if (gate.failed === 'frame') return 'frame';
  if (gate.failed === 'arms') return 'arms';
  return 'light';
}

// One plain line under the instruction, so nobody takes the drawing for a live error.
function exampleNote(read) {
  if (!read) return 'Example: what you see before the photo is taken.';
  if (read.ok) return 'Example: what you see when the pose is right.';
  if (read.failed === 'arms') return 'Example: what you see when your arms are crossed.';
  if (read.failed === 'frame') return 'Example: what you see when part of you is out of frame.';
  return 'Example: what you see before the photo is taken.';
}

const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// `gate` is the live gate result once the camera is on. Without it the
// figure rehearses the first instruction for this garment and the gate reads it.
export default function StandIn({ kind, gate, live = false }) {
  const rehearsing = !live;
  const act = rehearsing ? (kind === 'top' ? 'arms' : 'frame') : actFor(gate);
  const [from, to] = ACTS[act].map((name) => POSES[name]);
  const [view, setView] = useState(() => ({ p: from, read: rehearsing ? readGate(from, kind) : null }));

  useEffect(() => {
    const read = (p) => (rehearsing ? readGate(p, kind) : null);
    if (still() || from === to) { setView({ p: from, read: read(from) }); return undefined; }
    const shutter = createShutter();
    let raf = 0, t0 = performance.now(), held = false;
    const tick = (now) => {
      let t = (now - t0) / 1000;
      if (t > HOLD + MOVE + REST) { t0 = now; t = 0; held = false; shutter.reset(); }
      const p = mix(from, to, ease(Math.min(1, Math.max(0, (t - HOLD) / MOVE))));
      const r = read(p);
      // The real shutter rule: green must hold for 0.9 seconds.
      if (r && shutter.update(r.ok, now)) held = true;
      setView({ p, read: r, held });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [act, kind, rehearsing]); // eslint-disable-line react-hooks/exhaustive-deps

  const ok = rehearsing ? Boolean(view.read?.ok) : act === 'ok';
  const p = act === 'ok' ? POSES.square : view.p;
  const tapeScale = act === 'frame' ? p.s : 1;

  return (
    <div className={`standin ${live ? 'corner' : 'big'} act-${act} ${ok ? 'pass' : ''}`}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img"
        aria-label={rehearsing ? `A line figure on a tape mark. Example of the pose check saying: ${view.read?.say}` : 'A line figure acting out the instruction'}>
        <path className="crop" d={`M4 30 V4 H30 M${W - 30} 4 H${W - 4} V30 M${W - 4} ${H - 30} V${H - 4} H${W - 30} M30 ${H - 4} H4 V${H - 30}`} />
        {act === 'light' && <path className="window" d="M214 14 L290 4 M214 60 L290 76 M214 14 V60 M290 4 V76 M252 9 V68" />}
        <Tape s={tapeScale} />
        {act === 'two' && <Figure p={{ ...POSES.square, dx: 86, s: 0.94 }} className="figure second" />}
        <Figure p={p} className="figure" />
      </svg>
      {rehearsing && (
        <div className="cue">
          <p className="cue-say">{view.read?.say}</p>
          <p className="cue-note">{view.held ? 'Green for 0.9 seconds. The camera takes the photo here.' : exampleNote(view.read)}</p>
        </div>
      )}
    </div>
  );
}
