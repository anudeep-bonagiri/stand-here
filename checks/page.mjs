// Passes only when the page works for a stranger. Give it an address: node checks/page.mjs http://localhost:4985/
// Needs Playwright: set PLAYWRIGHT to where it is installed if it is not in this project.
import { createRequire } from 'node:module';
import { GARMENTS } from '../src/garments.js';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const url = process.argv[2] ?? 'http://localhost:4985/', b = await chromium.launch({ channel: 'chrome' }); let bad = 0;
const say = (ok, t) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'BAD '} ${t}`); };
{ // a phone on a 9 Mbit line with 100 ms of delay, nothing cached
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage(), cdp = await p.context().newCDPSession(p);
  await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 100, downloadThroughput: 9e6 / 8, uploadThroughput: 1.5e6 / 8 }); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const t = Date.now(); await p.goto(url, { waitUntil: 'commit' }); await p.waitForFunction(() => { const i = document.querySelector('.photo img.standing'); return i?.complete && i.naturalWidth > 0; }); say(Date.now() - t < 2000, `first picture on a phone in ${Date.now() - t} ms`);
  await p.waitForFunction(() => { const i = document.querySelector('.photo img.seated'); return i?.complete && i.naturalWidth > 0; }); say(true, `seated picture ready after ${Date.now() - t} ms`);
  const s = Date.now(); await p.click('.sit'); await p.waitForFunction(() => getComputedStyle(document.querySelector('.photo img.seated')).opacity === '1'); say(Date.now() - s < 1500, `sitting down takes ${Date.now() - s} ms`);
}
for (const [w, h] of [[390, 844], [390, 664], [360, 640], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]]) {
  const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage(); const err = []; p.on('pageerror', (e) => err.push(e.message)); await p.goto(url, { waitUntil: 'networkidle' });
  for (const g of GARMENTS) {
    await p.click(`.hung[aria-label="${g.title}"]`);
    for (const pose of ['standing', 'seated']) {
      if ((await p.getAttribute('.sit', 'aria-pressed')) !== String(pose === 'seated')) await p.click('.sit');
      const r = await p.evaluate(async (pose) => { const i = document.querySelector(`.photo img.${pose}`); await i.decode(); const box = (s) => document.querySelector(s).getBoundingClientRect(), a = box('.say'), rail = box('.rail'), stage = box('.stage'); return { src: i.src, made: document.querySelector('.made').innerText, look: document.querySelector('.say').innerText.includes('This shows the look, not the fit.'), side: document.documentElement.scrollWidth > innerWidth, over: innerWidth < 1000 ? a.bottom > rail.top + 6 : a.bottom > stage.bottom || a.top < rail.top + 60, quote: Boolean(document.querySelector('.say blockquote')) }; }, pose);
      if (!r.src.includes(`${pose}--${g.id}`) || !/^Made-up person\. AI-generated/.test(r.made) || !r.look || r.side || r.over || r.quote !== (pose === 'seated')) say(false, `${w}x${h} ${g.id} ${pose}: ${JSON.stringify(r)}`);
    }
  }
  say(!err.length, `${w}x${h}: eight pieces, both ways${err.length ? ', ' + err[0] : ''}`);
  if (w === 390 && h === 844) { const t = await p.evaluate(() => document.body.innerText); say(!/not connected|coming soon|undefined|NaN|\u2014/i.test(t), 'no "not connected", no broken words'); }
  if (w === 1440) { // keyboard only
    await p.reload({ waitUntil: 'networkidle' }); await p.keyboard.press('Tab'); await p.keyboard.press('Enter'); say(await p.evaluate(() => document.querySelector('.stage').classList.contains('sat')), 'first Tab then Enter sits her down');
  }
}
await b.close(); console.log(bad ? `${bad} problems` : 'page is fine'); process.exit(bad ? 1 : 0);
