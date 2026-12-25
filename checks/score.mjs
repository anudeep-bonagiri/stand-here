// Passes only when the garment score lets a fair copy through and fails a dyed, faded, wiped or swapped garment.
import { measure } from '../scripts/browser.mjs';
import { GARMENTS } from '../src/garments.js';
import { LINES, printLine } from '../src/score/lines.js';
const ids = GARMENTS.map((g) => g.id); let bad = 0, n = 0;
for (const c of await measure(ids.map((id) => ({ cloth: id, others: ids.filter((o) => o !== id) })))) {
  const g = GARMENTS.find((x) => x.id === c.id), line = g.plain ? null : printLine(c.rows);
  for (const [how, r] of Object.entries(c.rows)) {
    if (how === 'top against bottom') continue; // a fur collar is meant to differ from the hem
    const fair = ['left against right', 'worn, lit from one side', 'dimmer lamp', 'warmer lamp'].includes(how); if (how === 'print wiped' && line === null) continue;
    const kept = r.colour <= LINES.colour && (line === null || r.print >= line); n++;
    if (kept !== fair) { bad++; console.log(`BAD  ${c.id}, ${how}: colour ${r.colour.toFixed(1)}, print ${r.print.toFixed(0)}${line ? ` (line ${line.toFixed(0)})` : ''}, called ${kept ? 'kept' : 'lost'}`); }
  }
}
console.log(`${n - bad} of ${n} planted cases called right`); process.exit(bad ? 1 : 0);
