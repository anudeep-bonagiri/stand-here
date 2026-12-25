import test from 'node:test';
import assert from 'node:assert/strict';
import { handle, makeLimiter, forget } from '../server/route.mjs';
import { ClothsyError } from '../server/clothsy.mjs';

const jpeg = Buffer.from([0xff, 0xd8, 1, 2, 3]), env = { CLOTHSY_API_KEY: 'k' };
function api({ credits = 5, ...more } = {}) {
  const calls = [];
  return { calls, account: async () => ({ credits }), uploadImage: async (_, bytes) => { calls.push('upload'); calls.sizes = [...(calls.sizes ?? []), bytes.length]; return { id: `img${calls.length}`, expiresAt: new Date(Date.now() + 86400000).toISOString() }; }, startTryon: async (_, a) => { calls.push(a); return { id: 't1' }; }, getTryon: async () => ({ status: 'success', resultUrl: 'https://r/x.jpg' }), ...more };
}
const post = (over, a = api()) => handle({ method: 'POST', query: { agree: '1' }, body: jpeg, env, ...over }, a);
test.beforeEach(() => forget());

test('open only with a key and a credit left', async () => {
  const ask = (e, a) => { forget(); return handle({ method: 'GET', query: {}, env: e }, a).then((r) => r.json.open); };
  assert.equal(await ask({}, api()), false);
  assert.equal(await ask(env, api({ credits: 0 })), false);
  assert.equal(await ask(env, api({ credits: 1 })), true);
  assert.equal(await ask({ ...env, CREDITS_TO_KEEP: '3' }, api({ credits: 3 })), false);
  assert.equal(await ask(env, api({ account: async () => { throw new ClothsyError(503, 'UNAVAILABLE', 'x'); } })), false);
});
test('starts a try-on on the made-up seated person', async () => { const a = api(), r = await post({}, a); assert.equal(r.status, 202); assert.equal(r.json.id, 't1'); assert.ok(a.calls.at(-1).person.imageId && a.calls.at(-1).garment.imageId); assert.ok(Math.max(...a.calls.sizes) > 100000, 'her real picture is sent, read from disk'); });
test('the same photo gets the same key, another photo another key', async () => {
  const a = api(); await post({}, a); await post({}, a); await post({ body: Buffer.from([0xff, 0xd8, 9]) }, a);
  const [x, y, z] = a.calls.filter((c) => c.idempotencyKey).map((c) => c.idempotencyKey); assert.equal(x, y); assert.notEqual(x, z); assert.match(x, /^[a-f0-9]{40}$/);
});
test('the person is uploaded once and used again', async () => { const a = api(); await post({}, a); await post({}, a); assert.equal(a.calls.filter((c) => c === 'upload').length, 3); });
test('no tick, no photo, too big, not a picture: nothing is sent', async () => {
  for (const [over, status] of [[{ query: {} }, 403], [{ body: Buffer.alloc(0) }, 400], [{ body: Buffer.alloc(4 * 1024 * 1024 + 1) }, 413], [{ body: Buffer.from('<html>') }, 400]]) { const a = api(); assert.equal((await post(over, a)).status, status); assert.equal(a.calls.length, 0); }
});
test('out of credits: refused before anything is uploaded', async () => { const a = api({ credits: 0 }), r = await post({}, a); assert.equal(r.status, 402); assert.equal(a.calls.length, 0); });
test('a refusal by Clothsy is passed on as it is, without the key', async () => {
  const r = await post({ env: { CLOTHSY_API_KEY: 'secret-key' } }, api({ startTryon: async () => { throw new ClothsyError(422, 'GARMENT_REJECTED', 'no'); } }));
  assert.equal(r.status, 422); assert.equal(r.json.code, 'GARMENT_REJECTED'); assert.ok(!JSON.stringify(r).includes('secret-key'));
});
test('an unexpected error says nothing about itself', async () => { const r = await post({}, api({ startTryon: async () => { throw new Error('secret detail'); } })); assert.equal(r.status, 500); assert.ok(!JSON.stringify(r).includes('secret detail')); });
test('two tries in ten minutes, then a third is refused', () => { const ok = makeLimiter(2); assert.ok(ok('a', 0)); assert.ok(ok('a', 1)); assert.ok(!ok('a', 2)); assert.ok(ok('b', 2)); assert.ok(ok('a', 700000)); });
