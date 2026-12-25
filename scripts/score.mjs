// Measures all 16 saved try-ons and writes data/scores.json. Spends nothing.
import { readFile, writeFile } from 'node:fs/promises';
import { measure } from './browser.mjs';
import { GARMENTS } from '../src/garments.js';
import { CHAIRS } from '../src/score/chairs.js';
import { LINES, verdict } from '../src/score/lines.js';
import { planted } from './planted.mjs';
const control = await planted();
const runs = JSON.parse(await readFile('data/tryons.json', 'utf8')), look = process.argv.includes('--look');
const pairs = GARMENTS.flatMap((g) => ['standing', 'seated'].map((pose) => ({ g, pose, id: `${g.who}-${pose}` })));
const out = await measure(pairs.map(({ g, id }) => ({ id: g.id, before: `public/people/${id}.jpg`, after: `public/looks/${id}--${g.id}.jpg`, garment: g.id, chair: CHAIRS[id]?.chair, look })));
const round = (n) => Math.round(n * 10) / 10, rows = [];
for (const [i, r] of out.entries()) {
  const { g, pose, id } = pairs[i], line = control.printLines[g.id];
  if (r.picture) await writeFile(`${process.argv.at(-1)}/${id}--${g.id}.jpg`, Buffer.from(r.picture, 'base64'));
  rows.push({ garment: g.id, pose, colour: round(r.cloth.colour), print: line === null ? null : round(r.cloth.print), printLine: line && round(line), rest: round(r.rest.percent), face: round(r.face.percent), hands: round(r.hands.percent), chair: r.chair ? round(r.chair.percent) : null, seconds: round(runs.find((t) => t.person === id && t.garment === g.id && t.status === 'success').seconds), kept: verdict(r, line) });
}
const count = (pose, key) => { const l = rows.filter((r) => r.pose === pose && r.kept[key] !== null); return [l.filter((r) => r.kept[key]).length, l.length]; };
const median = (pose) => { const s = rows.filter((r) => r.pose === pose).map((r) => r.seconds).sort((a, b) => a - b); return round((s[3] + s[4]) / 2); };
const summary = Object.fromEntries(['standing', 'seated'].map((p) => [p, { colour: count(p, 'colour'), print: count(p, 'print'), rest: count(p, 'rest'), all: count(p, 'all'), medianSeconds: median(p) }]));
const times = rows.map((r) => r.seconds).sort((a, b) => a - b);
await writeFile('data/scores.json', JSON.stringify({ lines: LINES, planted: [control.right, control.total], median: times[8], fastest: times[0], slowest: times[15], summary, rows }, null, 1));
for (const r of rows) console.log(`${r.garment.padEnd(15)} ${r.pose.padEnd(9)} colour ${String(r.colour).padStart(5)} ${r.kept.colour ? 'kept' : 'LOST'}  print ${r.print === null ? '   -     ' : `${String(r.print).padStart(5)} (${r.printLine}) ${r.kept.print ? 'kept' : 'LOST'}`}  rest ${r.rest}% face ${r.face}% hands ${r.hands}% chair ${r.chair ?? '-'}% ${r.kept.rest ? 'same' : 'CHANGED'}  ${r.seconds} s`);
console.log(JSON.stringify(summary));
