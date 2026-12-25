// Pass lines for the score. They were set from the garment photos and from planted damage, before any result was measured.
export const LINES = {
  colour: 5,  // dimmer, warmer or one-sided light moves a garment by up to 4.2, dyeing or fading it moves it by 5.8 or more (npm run check:score)
  chair: 10, hands: 10, // from docs/KILL_TEST.md
  face: 2, rest: 2,     // one smeared wheel is 2.2% of the rest of the picture
};
// Print: halfway between the garment worn in side light, which should pass, and the garment with its print wiped out, which should not.
// When those two are under 15 points apart the print is too faint for this measure, and it says so instead of guessing.
export const printLine = (rows) => { const fair = Math.min(rows['worn, lit from one side'].print, rows['left against right'].print), wiped = rows['print wiped'].print; return fair - wiped < 15 ? null : (fair + wiped) / 2; };
export function verdict(r, line) {
  const v = { colour: r.cloth.colour <= LINES.colour, print: line == null ? null : r.cloth.print >= line, rest: r.rest.percent <= LINES.rest && r.face.percent <= LINES.face && r.hands.percent <= LINES.hands && (r.chair?.percent ?? 0) <= LINES.chair && r.sameShape && r.peopleAfter === 1 };
  return { ...v, all: v.colour && v.print !== false && v.rest };
}
