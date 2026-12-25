// Passes only when a stranger on a phone presses Sit down and sees, with the seated picture, the photo of the real piece
// and what the measure found for that exact picture. Reads it off the screen at BASE_URL.
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { GARMENTS } from '../src/garments.js';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const url = process.env.BASE_URL || 'http://localhost:4173/', scores = JSON.parse(await readFile('data/scores.json', 'utf8'));
const b = await chromium.launch({ channel: 'chrome' }), p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
const stop = async (saw) => { console.log(`FAIL: expected, after Sit down, a .proof block with the real piece's photo, "Color kept" or "Color off" and "Chair unchanged" or "Chair changed" as data/scores.json has them. Saw: ${saw}`); await b.close(); process.exit(1); };
try {
  await p.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
  if (!(await p.locator('.sit').count())) await stop(`no Sit down button at ${url} (title "${await p.title()}")`);
  const seen = [];
  for (const id of ['striped-shirt', 'green-trousers', 'patchwork-coat']) {
    const g = GARMENTS.find((x) => x.id === id), row = scores.rows.find((r) => r.garment === id && r.pose === 'seated');
    await p.click(`.hung[aria-label="${g.title}"]`); if ((await p.getAttribute('.sit', 'aria-pressed')) !== 'true') await p.click('.sit');
    const got = await p.evaluate((id) => { const e = document.querySelector('.stage .proof'); if (!e) return null; const r = e.getBoundingClientRect(), i = [...e.querySelectorAll('img')].find((x) => x.src.includes(id) && !x.src.includes('looks/')); return { text: e.innerText, shown: r.width > 0 && r.height > 0, piece: Boolean(i && i.complete && i.naturalWidth > 0), wide: document.documentElement.scrollWidth > innerWidth }; }, id);
    if (!got) await stop(`${id}: no .proof block inside the stage`);
    const colour = row.kept.colour ? /colou?r kept/i : /colou?r off/i, chair = row.chair > 10 ? /chair changed/i : /chair unchanged/i;
    if (!got.shown || !got.piece || got.wide || !colour.test(got.text) || !chair.test(got.text) || !got.text.includes(`${row.seconds} s`)) await stop(`${id}: ${JSON.stringify(got)}, wanted ${colour}, ${chair} and "${row.seconds} s"`);
    seen.push(`${id}: ${got.text.replace(/\s+/g, ' ')}`);
  }
  console.log(`ok: ${seen.join(' | ')}`); await b.close();
} catch (e) { await stop(e.message.split('\n')[0]); }
