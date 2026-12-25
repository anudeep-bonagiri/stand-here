// The kill test, exactly as docs/KILL_TEST.md says. Exits 0 only when it passes.
import { readFile } from 'node:fs/promises';
import { measure } from '../scripts/browser.mjs';
import { CHAIRS } from '../src/score/chairs.js';
const PAIRS = ['striped-shirt', 'green-trousers', 'velvet-coat'], ID = 'ada-seated', LINE = 10;
const json = (f) => readFile(f, 'utf8').then(JSON.parse, () => null);
const runs = (await json('data/tryons.json')) ?? [], eye = (await json('data/kill-eye.json')) ?? {};
const mine = PAIRS.map((g) => runs.filter((r) => r.person === ID && r.garment === g).pop());
if (mine.some((r) => !r)) { console.log('FAIL: the three try-ons have not been run'); process.exit(1); }
const refused = mine.filter((r) => r.status !== 'success');
for (const r of refused) console.log(`FAIL: ${r.garment} was ${r.status} ${r.code ?? ''} ${r.message ?? ''}`);
if (refused.length) process.exit(1);
const out = await measure(mine.map((r) => ({ id: r.garment, before: `public/people/${ID}.jpg`, after: r.file, chair: CHAIRS[ID].chair })));
let melted = 0;
for (const r of out) {
  const e = eye[r.id]; if (!e) { console.log(`FAIL: ${r.id} has not been looked at by eye yet (data/kill-eye.json)`); process.exitCode = 1; }
  const why = [r.chair.percent > LINE && 'chair', r.hands.percent > LINE && 'hands', !r.sameShape && 'shape', r.peopleAfter !== 1 && 'people', e && !e.whole && `eye: ${e.note}`].filter(Boolean); if (why.length) melted++;
  console.log(`${r.id}: chair ${r.chair.percent.toFixed(1)}%, hands ${r.hands.percent.toFixed(1)}%, face ${r.face.percent.toFixed(1)}%, rest ${r.rest.percent.toFixed(1)}%, ${r.size.join('x')}, ${why.length ? `MELTED (${why.join(', ')})` : 'whole'}`);
}
console.log(melted >= 2 ? `FAIL: ${melted} of 3 melted` : `${melted} of 3 melted, the line is 2`); if (melted >= 2) process.exitCode = 1;
