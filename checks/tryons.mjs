// Passes only when all 16 try-ons are on disk as Clothsy sent them, timed, and running them again would spend nothing.
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { GARMENTS } from '../src/garments.js';
const log = JSON.parse(await readFile('data/tryons.json', 'utf8')), pairs = GARMENTS.flatMap((g) => ['standing', 'seated'].map((p) => `${g.who}-${p}:${g.id}`));
let bad = 0; const no = (t) => { bad++; console.log('BAD  ' + t); };
for (const pair of pairs) {
  const [person, garment] = pair.split(':'), rows = log.filter((r) => r.person === person && r.garment === garment), good = rows.filter((r) => r.status === 'success');
  const bytes = await readFile(`public/looks/${person}--${garment}.jpg`).catch(() => null);
  if (!bytes) no(`${pair}: no picture`); else if (!bytes.includes('compositeWithTrainedAlgorithmicMedia')) no(`${pair}: Clothsy's AI label is gone from the file`);
  if (good.length !== 1) no(`${pair}: ${good.length} successful runs on record`); else if (!(good[0].seconds > 0)) no(`${pair}: not timed`);
}
const spent = log.reduce((s, r) => s + r.credits, 0); if (spent > 17) no(`${spent} credits spent`);
if (!bad) { const again = execFileSync('node', ['scripts/tryon.mjs', ...pairs], { env: { ...process.env, CLOTHSY_API_KEY: 'not-a-key' } }).toString(); if ((again.match(/already saved, nothing spent/g) ?? []).length !== 16) no('a second run would spend something'); }
const s = log.filter((r) => r.seconds).map((r) => r.seconds).sort((a, b) => a - b);
console.log(`${pairs.length - bad >= 0 ? pairs.length : 0} pairs wanted, ${log.filter((r) => r.status === 'success').length} done, ${spent} credits spent, median ${s.length ? s[s.length >> 1].toFixed(1) : '-'} s, fastest ${s[0]?.toFixed(1)}, slowest ${s.at(-1)?.toFixed(1)}`);
process.exit(bad ? 1 : 0);
