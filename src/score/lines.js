// Pass lines for the score. They were set from the garment photos and from planted damage, before any result was measured.
export const LINES = {
  colour: 5,  // a dimmer or warmer lamp moves a garment by up to 3.6, dyeing or fading it moves it by 5.8 or more (npm run check:score)
  chair: 10, hands: 10, // from docs/KILL_TEST.md
  face: 2, rest: 2,     // one smeared wheel is 2.2% of the rest of the picture
};
// Print: halfway between how alike the garment's own left and right halves are, and how alike it is to itself with the print wiped out.
export const printLine = (rows) => (rows['left against right'].print + rows['print wiped'].print) / 2;
export function verdict(r, line) {
  const v = { colour: r.cloth.colour <= LINES.colour, print: line == null ? null : r.cloth.print >= line, rest: r.rest.percent <= LINES.rest && r.face.percent <= LINES.face && r.hands.percent <= LINES.hands && (r.chair?.percent ?? 0) <= LINES.chair && r.sameShape && r.peopleAfter === 1 };
  return { ...v, all: v.colour && v.print !== false && v.rest };
}
