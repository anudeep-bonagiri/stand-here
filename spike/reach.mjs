// Part of the spike that needs no key: is the Clothsy API live at the
// documented address, and does it answer in the documented shape?
// This does NOT run a try-on. It proves reach and error shape only.
import { account, startTryon, BASE } from '../server/clothsy.mjs';

let ok = true;
async function expect(label, fn, status, code) {
  const t0 = performance.now();
  try {
    await fn();
    console.log(`FAIL ${label}: the call worked without a real key`);
    ok = false;
  } catch (e) {
    const ms = Math.round(performance.now() - t0);
    const pass = e.status === status && e.code === code;
    if (!pass) ok = false;
    console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}: HTTP ${e.status ?? 'none'} ${e.code ?? e.message} in ${ms} ms (docs say ${status} ${code})`);
  }
}

console.log(`Clothsy reach check against ${BASE}. No key used. No try-on is run.`);
await expect('GET /account with a made-up key', () => account('clothsy_live_not_a_real_key'), 401, 'INVALID_API_KEY');
await expect('POST /tryons with a made-up key', () => startTryon('clothsy_live_not_a_real_key', {
  person: { url: 'https://example.com/p.jpg' }, garment: { url: 'https://example.com/g.jpg' }, title: 'Reach check',
}), 401, 'INVALID_API_KEY');
console.log(ok
  ? 'Result: the API is live and rejects a bad key the way its docs say. Try-on itself is still unproven.'
  : 'Result: the API did not answer the way its docs say.');
process.exit(ok ? 0 : 1);
