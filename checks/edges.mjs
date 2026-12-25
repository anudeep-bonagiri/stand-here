// Passes only when the things a judge tries next hold on a phone 390 px wide, at BASE_URL:
// pressing twice, the wrong file, and the live service closed or unreachable. Every send is blocked, so it spends nothing.
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const url = process.env.BASE_URL || 'http://localhost:4173/', live = JSON.parse(await readFile('data/live-try.json', 'utf8'));
const b = await chromium.launch({ channel: 'chrome' }), bad = [], ok = [];
const open = async (down) => { const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage(); p.posts = 0; p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message));
  await p.route('**/api/tryon**', (r) => { if (r.request().method() === 'POST') { p.posts++; return r.abort(); } return down ? r.abort() : r.continue(); });
  await p.goto(url, { waitUntil: 'networkidle', timeout: 30000 }); return p; };
try {
  { // twice in a row
    const p = await open(false); await p.click('.sit'); await p.click('.sit'); await p.click('.sit');
    const sat = await p.getAttribute('.sit', 'aria-pressed'); (sat === 'true' && !p.errs.length ? ok : bad).push(`three quick presses: seated ${sat}, ${p.errs.length} page errors`);
    // the wrong file, only where the live hanger is open
    if (await p.locator('.hung.add').count()) {
      await p.click('.hung.add'); await p.check('dialog input[type=checkbox]');
      for (const [name, file] of [['a text file named .jpg', { name: 'coat.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('this is not a picture') }], ['a photo with a face in it', 'public/people/ada-seated.jpg']]) {
        await p.setInputFiles('dialog input[type=file]', file); const said = await p.locator('dialog .error').innerText({ timeout: 20000 }).catch(() => '');
        (said && p.posts === 0 ? ok : bad).push(`${name}: "${said}", ${p.posts} sent`);
      }
    } else ok.push('live hanger closed on this server, wrong-file test skipped');
  }
  { // the live route cannot be reached
    const p = await open(true), n = await p.locator('.hung.add').count(); let text = '', pic = false;
    if (n) { await p.click('.hung.add'); await p.waitForTimeout(500); text = await p.evaluate(() => (document.querySelector('dialog[open]') ?? document.querySelector('.stage')).innerText); pic = await p.evaluate(() => [...document.querySelectorAll('img')].some((i) => /live-try/.test(i.src) && i.complete && i.naturalWidth > 0)); }
    const good = n && /recorded/i.test(text) && text.includes(`${live.secondsFromPhotoToPicture} s`) && pic && p.posts === 0;
    (good ? ok : bad).push(`live route down: expected the Yours hanger to open a run labelled Recorded with "${live.secondsFromPhotoToPicture} s" and its picture; saw ${n ? `"${text.replace(/\s+/g, ' ').slice(0, 90)}", picture ${pic}` : 'no Yours hanger at all'}`);
  }
} catch (e) { bad.push(e.message.split('\n')[0]); }
await b.close(); console.log(bad.length ? `FAIL: ${bad.join(' | ')} (fine: ${ok.join(' | ') || 'nothing'})` : `ok: ${ok.join(' | ')}`); process.exit(bad.length ? 1 : 0);
