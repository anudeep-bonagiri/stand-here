// Runs the garment score on planted cases: fair copies it should pass, damage it should fail.
import { measure } from './browser.mjs';
import { GARMENTS } from '../src/garments.js';
import { LINES, printLine } from '../src/score/lines.js';
export async function planted() {
  const ids = GARMENTS.map((g) => g.id), out = { right: 0, total: 0, wrong: [], printLines: {} };
  for (const c of await measure(ids.map((id) => ({ cloth: id, others: ids.filter((o) => o !== id) })))) {
    const line = GARMENTS.find((x) => x.id === c.id).plain ? null : printLine(c.rows); out.printLines[c.id] = line;
    for (const [how, r] of Object.entries(c.rows)) {
      if (how === 'top against bottom' || (how === 'print wiped' && line === null)) continue; // a fur collar is meant to differ from the hem
      const fair = ['left against right', 'worn, lit from one side', 'dimmer lamp', 'warmer lamp'].includes(how), kept = r.colour <= LINES.colour && (line === null || r.print >= line);
      out.total++; if (kept === fair) out.right++; else out.wrong.push(`${c.id}, ${how}: colour ${r.colour.toFixed(1)}, print ${r.print.toFixed(0)}${line ? ` (line ${line.toFixed(0)})` : ''}, called ${kept ? 'kept' : 'lost'}`);
    }
  }
  return out;
}
