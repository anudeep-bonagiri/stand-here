// The rail. Every photo is a museum piece released as CC0 by the Smithsonian National Museum of
// African American History and Culture. `page` is the museum's own record of it.
// The maker's labels inside the neck of the denim jacket and the suit jacket were painted over by me, so no brand shows.
// `colour` is taken from the piece itself and paints the button while it is worn.
// `who` is the made-up person who wears it. `plain` means one colour with no print to keep.
const at = (n) => `https://nmaahc.si.edu/object/nmaahc_2007.3.${n}`;
export const GARMENTS = [
  { id: 'striped-shirt', noun: 'shirt', colour: '#f0dc28', on: '#1d1a15', title: 'Striped shirt', kind: 'top', who: 'ada', page: at('855') },
  { id: 'velvet-coat', noun: 'coat', colour: '#4a1a5e', on: '#fff', title: 'Long purple velvet coat', kind: 'coat', who: 'ada', page: at('947') },
  { id: 'denim-jacket', noun: 'jacket', colour: '#35548c', on: '#fff', title: 'Blue denim jacket', kind: 'top', who: 'ada', plain: true, page: at('899') },
  { id: 'yellow-dress', noun: 'dress', colour: '#ecc449', on: '#1d1a15', title: 'Yellow dress with a full skirt', kind: 'dress', who: 'ada', plain: true, page: at('820') },
  { id: 'striped-vest', noun: 'vest', colour: '#7a5a2a', on: '#fff', title: 'Brown and yellow striped vest', kind: 'top', who: 'ada', page: at('924') },
  { id: 'green-trousers', noun: 'trousers', colour: '#4d6f69', on: '#fff', title: 'Green pleated trousers', kind: 'trousers', who: 'ada', page: at('610.2') },
  { id: 'patchwork-coat', noun: 'coat', colour: '#a81f2e', on: '#fff', title: 'Patchwork coat', kind: 'coat', who: 'ada', page: at('875') },
  { id: 'suit-jacket', noun: 'jacket', colour: '#5f5142', on: '#fff', title: 'Beige suit jacket', kind: 'top', who: 'ada', plain: true, page: at('689') },
].map((g) => ({ ...g, file: `${g.id}.jpg` }));
