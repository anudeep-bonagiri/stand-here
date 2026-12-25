// Passes only when the measure catches planted damage and leaves an undamaged picture alone.
import { measure } from '../scripts/browser.mjs';
import { CHAIRS } from '../src/score/chairs.js';
const LINE = 10, want = {
  none: 'fine', 'saved again as a JPEG': 'fine', 'moved one pixel': 'fine', 'a little brighter': 'fine',
  'wheel smeared': 'melted', 'wheel redrawn turned': 'melted', 'hands smeared': 'melted',
};
let bad = 0;
for (const [id, at] of Object.entries(CHAIRS)) for (const r of await measure(Object.keys(want).map((plant) => ({ id, before: `public/people/${id}.jpg`, plant, chair: at.chair, at })))) {
  const got = r.chair.percent > LINE || r.hands.percent > LINE ? 'melted' : 'fine', ok = got === want[r.plant]; if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'BAD '} ${id}, ${r.plant}: chair ${r.chair.percent.toFixed(1)}%, hands ${r.hands.percent.toFixed(1)}%, called ${got}`);
}
process.exit(bad ? 1 : 0);
