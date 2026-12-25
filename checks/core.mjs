// Passes only when a second made-up adult, in a chair of their own, wears three pieces standing and seated,
// and the chair and hands hold by the same rule as docs/KILL_TEST.md. Reads saved results. Spends nothing.
import { readFile } from 'node:fs/promises';
import { measure } from '../scripts/browser.mjs';
import { CHAIRS } from '../src/score/chairs.js';
const LINE = 10, log = JSON.parse(await readFile('data/tryons.json', 'utf8')), people = JSON.parse(await readFile('data/people.json', 'utf8'));
const stop = (saw) => { console.log(`FAIL: expected a second made-up adult with 3 pieces standing and seated, chair and hands whole in at least 2 of 3. Saw: ${saw}`); process.exit(1); };
const good = log.filter((r) => r.status === 'success' && !r.person.startsWith('ada-'));
const names = [...new Set(good.map((r) => r.person.replace(/-(standing|seated)$/, '')))];
const pieces = (n, pose) => good.filter((r) => r.person === `${n}-${pose}`).map((r) => r.garment);
const who = names.find((n) => pieces(n, 'seated').filter((g) => pieces(n, 'standing').includes(g)).length >= 3);
if (!who) stop(`${names.length ? names.join(', ') + ' with too few pieces' : 'only ada'} in data/tryons.json`);
for (const pose of ['standing', 'seated']) if (!people.some((r) => r.id === `${who}-${pose}` && r.kept && r.prompt && r.seed && r.model)) stop(`${who}-${pose} has no kept prompt, seed and model in data/people.json`);
if (!CHAIRS[`${who}-seated`]) stop(`${who}-seated has no chair marked in src/score/chairs.js`);
const both = pieces(who, 'seated').filter((g) => pieces(who, 'standing').includes(g)).slice(0, 3);
for (const g of both) for (const pose of ['standing', 'seated']) if (!(await readFile(`public/looks/${who}-${pose}--${g}.jpg`).catch(() => Buffer.alloc(0))).includes('compositeWithTrainedAlgorithmicMedia')) stop(`public/looks/${who}-${pose}--${g}.jpg is missing or lost Clothsy's AI label`);
const out = await measure(both.map((g) => ({ id: g, before: `public/people/${who}-seated.jpg`, after: `public/looks/${who}-seated--${g}.jpg`, chair: CHAIRS[`${who}-seated`].chair })));
const melted = out.filter((r) => r.chair.percent > LINE || r.hands.percent > LINE || !r.sameShape || r.peopleAfter !== 1);
const line = `${who}: ${out.map((r) => `${r.id} chair ${r.chair.percent.toFixed(1)}% hands ${r.hands.percent.toFixed(1)}%`).join(', ')}, ${melted.length} of 3 melted`;
if (melted.length >= 2) stop(line); console.log(`ok: ${line}`);
