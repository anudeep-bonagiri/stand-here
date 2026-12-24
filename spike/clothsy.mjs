// Spike part 2: one good and one bad photo, same garment, started together.
// Prints real values from Clothsy or says in one line what is missing.
//
//   node spike/clothsy.mjs <good.jpg> <bad.jpg> <garment.jpg> "<garment title>"
//
// Costs up to 2 credits. Photos must be of a consenting adult.
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { account, uploadImage, startTryon, waitForTryon } from '../server/clothsy.mjs';

const key = process.env.CLOTHSY_API_KEY;
if (!key) {
  console.error('CLOTHSY_API_KEY is not set. Run: hack secret set CLOTHSY_API_KEY, then hack secret env');
  process.exit(2);
}
const [good, bad, garment, title = 'Garment'] = process.argv.slice(2);
if (!good || !bad || !garment) {
  console.error('Give three photos: node spike/clothsy.mjs <good.jpg> <bad.jpg> <garment.jpg> "<garment title>"');
  process.exit(2);
}
const type = (f) => (f.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg');
const secs = (t0) => ((performance.now() - t0) / 1000).toFixed(1);

try {
  const before = await account(key);
  console.log(`credits before: ${before.credits} (scope: ${before.scope})`);

  const tUp = performance.now();
  const [g, b, gar] = await Promise.all([good, bad, garment].map(async (f) =>
    uploadImage(key, await readFile(f), type(f))));
  console.log(`3 uploads done in ${secs(tUp)} s`);

  const run = async (label, imageId) => {
    const t0 = performance.now();
    try {
      const started = await startTryon(key, {
        person: { imageId }, garment: { imageId: gar.id }, title, idempotencyKey: randomUUID(),
      });
      const startS = secs(t0);
      const done = await waitForTryon(key, started.id);
      console.log(`${label}: start answered in ${startS} s, ${done.status} after ${secs(t0)} s`);
      console.log(`${label}: ${done.resultUrl ?? done.message}`);
      return done.status;
    } catch (e) {
      console.log(`${label}: refused after ${secs(t0)} s with HTTP ${e.status} ${e.code}: ${e.message}`);
      return e.code;
    }
  };
  // Started in the same instant: this also answers whether parallel starts are allowed.
  const [goodStatus] = await Promise.all([run('good photo', g.id), run('bad photo', b.id)]);

  const after = await account(key);
  console.log(`credits after: ${after.credits} (used ${before.credits - after.credits})`);
  console.log('Open both result links and compare them by eye. Links last 24 hours.');
  process.exit(goodStatus === 'success' ? 0 : 1);
} catch (e) {
  console.error(e.code === 'INVALID_API_KEY'
    ? 'Clothsy says the key is wrong or revoked (401 INVALID_API_KEY). Set a fresh one: hack secret set CLOTHSY_API_KEY'
    : `Clothsy call failed: HTTP ${e.status ?? 'none'} ${e.code ?? ''} ${e.message}`);
  process.exit(1);
}
