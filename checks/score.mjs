// Passes only when the garment score lets a fair copy through and fails a dyed, faded, wiped or swapped garment.
import { planted } from '../scripts/planted.mjs';
const p = await planted(); for (const w of p.wrong) console.log('BAD  ' + w);
console.log(`${p.right} of ${p.total} planted cases called right`); process.exit(p.wrong.length ? 1 : 0);
