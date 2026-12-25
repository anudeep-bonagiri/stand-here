// Runs saved try-ons: one person picture, one garment, one credit.
//   node --env-file=.env.local scripts/tryon.mjs ada-seated:striped-shirt [more pairs]
// Never pays twice: a pair whose result is on disk is skipped, and the idempotency key comes from the two files,
// so even a run that died half way gets the same try-on back from Clothsy instead of a new one.
// The result is copied byte for byte, because the link dies after 24 hours and the file carries Clothsy's AI label.
import { createHash } from 'node:crypto';
import { readFile, writeFile, access, mkdir } from 'node:fs/promises';
import { account, uploadImage, startTryon, waitForTryon } from '../server/clothsy.mjs';
import { GARMENTS } from '../src/garments.js';

const MOST = Number(process.env.CREDIT_LIMIT ?? 17); // credits this project may spend in total
const LOG = 'data/tryons.json', key = process.env.CLOTHSY_API_KEY;
const read = (f) => readFile(f, 'utf8').then(JSON.parse, () => []);
const have = (f) => access(f).then(() => true, () => false);
if (!key) throw new Error('CLOTHSY_API_KEY is not set');
await mkdir('public/looks', { recursive: true });

for (const pair of process.argv.slice(2)) {
  const [person, gid] = pair.split(':'), garment = GARMENTS.find((g) => g.id === gid), file = `public/looks/${person}--${gid}.jpg`;
  if (!garment) throw new Error(`No garment called ${gid}`);
  if (await have(file)) { console.log(`${pair}: already saved, nothing spent`); continue; }
  const log = await read(LOG), spent = log.reduce((s, r) => s + r.credits, 0);
  if (spent >= MOST) { console.log(`${pair}: stopped, ${spent} of ${MOST} credits are spent`); break; }
  const [who, what] = await Promise.all([readFile(`public/people/${person}.jpg`), readFile(`public/garments/${garment.file}`)]);
  const idem = createHash('sha256').update(who).update(what).update(garment.title).digest('hex').slice(0, 40);
  const row = { person, garment: gid, at: new Date().toISOString() }, before = (await account(key)).credits;
  try {
    const t0 = Date.now(), [p, g] = await Promise.all([uploadImage(key, who), uploadImage(key, what)]), t1 = Date.now();
    const started = await startTryon(key, { person: { imageId: p.id }, garment: { imageId: g.id }, title: garment.title, idempotencyKey: idem });
    const done = await waitForTryon(key, started.id), t2 = Date.now();
    Object.assign(row, { status: done.status, message: done.message, uploadSeconds: (t1 - t0) / 1000, seconds: (t2 - t1) / 1000 });
    if (done.status === 'success') {
      const res = await fetch(done.resultUrl); if (!res.ok) throw new Error(`The result link answered ${res.status}`);
      const bytes = Buffer.from(await res.arrayBuffer()); row.type = res.headers.get('content-type'); row.bytes = bytes.length; row.file = file;
      await writeFile(file, bytes);
    }
  } catch (e) { Object.assign(row, { status: 'refused', code: e.code ?? 'ERROR', message: e.message }); }
  const after = (await account(key)).credits; row.credits = before - after; row.creditsLeft = after;
  log.push(row); await writeFile(LOG, JSON.stringify(log, null, 1));
  console.log(`${pair}: ${row.status}${row.code ? ' ' + row.code : ''}${row.message ? ', ' + row.message : ''}${row.seconds ? `, ${row.seconds.toFixed(1)} s` : ''}, ${row.credits} credit, ${after} left`);
}
