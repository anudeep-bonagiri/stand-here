// Passes only when every quoted word is still on the page it is linked to. Three polite requests.
import { NOTES, SOURCES } from '../src/notes.js';
import { GARMENTS } from '../src/garments.js';
const plain = (t) => t.replace(/<[^>]+>/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(n)).replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&(quot|amp|nbsp|rsquo|lsquo|ndash|frac34);/g, (_, n) => ({ quot: '"', amp: '&', nbsp: ' ', rsquo: "'", lsquo: "'", ndash: '–', frac34: '3/4' })[n]).replace(/[‘’]/g, "'").replace(/\s+/g, ' ');
const pages = {}; let bad = 0, n = 0;
for (const url of new Set(Object.values(SOURCES).map((s) => s.url))) { const r = await fetch(url, { headers: { 'user-agent': 'quote-check/1.0' } }); pages[url] = r.ok ? plain(await r.text()) : ''; if (!r.ok) console.log(`BAD  ${url} answered ${r.status}`); await new Promise((d) => setTimeout(d, 1500)); }
for (const g of GARMENTS) { if (!NOTES[g.id]?.length) { bad++; console.log(`BAD  ${g.id} has no notes`); } for (const note of NOTES[g.id] ?? []) for (const part of note.said) { n++; if (!pages[SOURCES[note.from].url].includes(plain(part))) { bad++; console.log(`BAD  not on the page: ${part}`); } } }
console.log(`${n - bad} of ${n} quotes found word for word`); process.exit(bad ? 1 : 0);
