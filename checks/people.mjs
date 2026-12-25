// Passes only when every person picture is one the plan allows: under 4 MB, one person found, how it was made on record, and marked for the measure.
import { readFile, stat } from 'node:fs/promises';
import { measure } from '../scripts/browser.mjs';
import { CHAIRS } from '../src/score/chairs.js';
const ids = ['ada-standing', 'ada-seated'], log = JSON.parse(await readFile('data/people.json', 'utf8'));
let bad = 0; const no = (t) => { bad++; console.log('BAD  ' + t); };
for (const id of ids) {
  const size = await stat(`public/people/${id}.jpg`).then((s) => s.size, () => 0), row = log.findLast((r) => r.id === id && r.kept);
  if (!size) no(`${id}: no picture`); else if (size > 4 * 1024 * 1024) no(`${id}: over 4 MB`);
  if (!row?.prompt || !row.seed || !row.model) no(`${id}: prompt, seed or model is not on record as kept`);
  if (id.endsWith('seated') && !CHAIRS[id]) no(`${id}: chair not marked`);
}
if (!bad) for (const r of await measure(ids.map((id) => ({ id, before: `public/people/${id}.jpg`, chair: CHAIRS[id]?.chair })))) {
  if (r.people !== 1) no(`${r.id}: ${r.people} people found`); else console.log(`ok   ${r.id}: one person, ${r.size.join('x')}`);
}
process.exit(bad ? 1 : 0);
