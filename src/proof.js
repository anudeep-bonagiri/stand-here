// The proof sheet: ten pairs. Each pair is the same person and garment,
// shot once without the gate and once with it.
//
// Every value here comes from a real run. A shot that has not been made is
// null and the page says "not shot yet". Nothing is filled in by hand ahead
// of the run.
//
// A shot looks like:
//   { img: '/proof/03-gated.jpg', secs: 14.2, marks: [true, false, true, true] }
// `secs` is measured shutter to picture. `marks` follow MARKS, scored by hand.

export const MARKS = ['Shape', 'Length', 'Print or colour', 'Rest of outfit'];

export const PAIRS = Array.from({ length: 10 }, (_, i) => ({ n: i + 1, ungated: null, gated: null }));

// Seconds for the cold path (pick a file, upload, wait). Null until measured.
export const COLD_BASELINE_SECS = null;

const scored = (shot) => Boolean(shot && Array.isArray(shot.marks) && shot.marks.length === MARKS.length);
const passed = (shot) => scored(shot) && shot.marks.every(Boolean);

// Counts come from the marks. The headline and the row labels read this.
export function tally(pairs = PAIRS) {
  const row = (side) => ({
    shot: pairs.filter((p) => p[side]).length,
    scored: pairs.filter((p) => scored(p[side])).length,
    pass: pairs.filter((p) => passed(p[side])).length,
  });
  const ungated = row('ungated');
  const gated = row('gated');
  return {
    total: pairs.length,
    ungated,
    gated,
    shot: ungated.shot + gated.shot,
    complete: pairs.length > 0 && ungated.scored === pairs.length && gated.scored === pairs.length,
  };
}
