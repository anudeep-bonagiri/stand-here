// The rail. Every photo is a museum piece released as CC0 by the Smithsonian National Museum of
// African American History and Culture. `page` is the museum's own record of it.
// The maker's labels inside the neck of the denim jacket and the suit jacket were painted over by me, so no brand shows.
// `who` is the made-up person who wears it. `plain` means one colour with no print to keep.
const at = (n) => `https://nmaahc.si.edu/object/nmaahc_2007.3.${n}`;
export const GARMENTS = [
  { id: 'striped-shirt', title: 'Striped shirt', kind: 'top', who: 'ada', page: at('855') },
  { id: 'velvet-coat', title: 'Long purple velvet coat', kind: 'coat', who: 'ada', page: at('947') },
  { id: 'denim-jacket', title: 'Blue denim jacket', kind: 'top', who: 'ada', plain: true, page: at('899') },
  { id: 'yellow-dress', title: 'Yellow dress with a full skirt', kind: 'dress', who: 'ada', plain: true, page: at('820') },
  { id: 'striped-vest', title: 'Brown and yellow striped vest', kind: 'top', who: 'ada', page: at('924') },
  { id: 'green-trousers', title: 'Green pleated trousers', kind: 'trousers', who: 'ada', page: at('610.2') },
  { id: 'patchwork-coat', title: 'Patchwork coat', kind: 'coat', who: 'ada', page: at('875') },
  { id: 'suit-jacket', title: 'Beige suit jacket', kind: 'top', who: 'ada', plain: true, page: at('689') },
].map((g) => ({ ...g, file: `${g.id}.jpg` }));
