// Passes only when every number the entry claims can be worked out again from rows on disk:
// the README table, a fresh set the pass lines were not tuned on, live timing against the plain script, and marks by a person.
import { readFile } from 'node:fs/promises';
import { NOTES } from '../src/notes.js';
const json = (f) => readFile(f, 'utf8').then(JSON.parse, () => null), bad = [], ok = [];
const median = (l) => { const s = [...l].sort((a, b) => a - b); return s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
const scores = await json('data/scores.json'), readme = await readFile('README.md', 'utf8'), S = scores.summary;
const tuned = new Set(scores.rows.map((r) => `${r.who ?? 'ada'}:${r.garment}:${r.pose}`));
// 1. the README says what data/scores.json says
for (const [label, a, c] of [['Color kept', `${S.standing.colour[0]} of ${S.standing.colour[1]}`, `${S.seated.colour[0]} of ${S.seated.colour[1]}`], ['All of it', `${S.standing.all[0]} of ${S.standing.all[1]}`, `${S.seated.all[0]} of ${S.seated.all[1]}`], ['Median seconds', S.standing.medianSeconds.toFixed(1), S.seated.medianSeconds.toFixed(1)]]) {
  const line = readme.split('\n').find((l) => l.startsWith(`| ${label}`)) ?? '';
  (line.includes(`| ${a} | ${c} |`) ? ok : bad).push(`README "${label}": expected ${a} and ${c}, saw "${line}"`);
}
// 2. fresh pictures, measured with the same lines
const fresh = await json('data/fresh.json'), rows = (fresh?.rows ?? []).filter((r) => !tuned.has(`${r.who}:${r.garment}:${r.pose}`));
if (rows.length >= 6 && JSON.stringify(fresh.lines) === JSON.stringify(scores.lines)) ok.push(`fresh set: ${rows.length} pictures, color kept in ${rows.filter((r) => r.kept.colour).length}`);
else bad.push(`fresh set: expected 6 or more pictures outside the 16 the lines were tuned on, same lines, in data/fresh.json; saw ${fresh ? `${rows.length} rows` : 'no file'}`);
// 3. seconds from photo to picture: the plain script against the page, 5 live runs each
const lat = await json('data/latency.json'), runs = (w) => (lat?.runs ?? []).filter((r) => r.way === w && r.tryonId && r.seconds > 0);
if (runs('script').length >= 5 && runs('page').length >= 5) { const a = median(runs('script').map((r) => r.seconds)), c = median(runs('page').map((r) => r.seconds)); (readme.includes(a.toFixed(1)) && readme.includes(c.toFixed(1)) ? ok : bad).push(`timing: script median ${a.toFixed(1)} s, page median ${c.toFixed(1)} s over ${runs('script').length} and ${runs('page').length} runs, both must be in the README`); }
else bad.push(`timing: expected 5 live runs each for "script" and "page" in data/latency.json; saw ${lat ? `${runs('script').length} and ${runs('page').length}` : 'no file'} (data/live-try.json has 1 run)`);
// 4. marks by a person, and the before and after: how many of the checks wheelchair users name can be seen in each picture
const marks = await json('data/marks.json'), spots = Object.values(NOTES).flat().length, seen = marks?.seen ?? [];
if (marks && !/claude|model|\bai\b/i.test(marks.by ?? 'claude') && Object.keys(marks.pictures ?? {}).length >= 16 && seen.length === spots) { const up = seen.filter((s) => s.standing).length, down = seen.filter((s) => s.seated).length; (readme.includes(`${up} of ${spots}`) && readme.includes(`${down} of ${spots}`) ? ok : bad).push(`impact: a person could check ${up} of ${spots} things in the standing pictures and ${down} of ${spots} seated, both must be in the README`); }
else bad.push(`marks: expected data/marks.json by a person, 16 pictures and ${spots} check spots marked standing and seated; saw ${marks ? `by "${marks.by}", ${seen.length} spots` : 'no file (data/eye.json is by Claude Code)'}`);
console.log(bad.length ? `FAIL: ${bad.join(' | ')} (fine: ${ok.length})` : `ok: ${ok.join(' | ')}`); process.exit(bad.length ? 1 : 0);
