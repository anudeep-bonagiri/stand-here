import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handle } from '../server/route.mjs';
import { GARMENTS } from '../src/garments.js';

const base = { origin: 'http://localhost', body: Buffer.from([0xff, 0xd8, 0xff]) };
const post = (query, env = { CLOTHSY_API_KEY: 'test-key' }, body = base.body) =>
  handle({ method: 'POST', query: { consent: '1', key: 'abcd1234', garment: 'top', ...query }, env, origin: base.origin, body },
    { getTryon: async () => { throw new Error('must not be called'); } });

test('with no key the route says not connected and calls nothing', async () => {
  const health = await handle({ method: 'GET', query: {}, env: {}, origin: base.origin });
  assert.equal(health.json.connected, false);
  const r = await post({}, {});
  assert.equal(r.status, 503);
  assert.equal(r.json.code, 'NOT_CONNECTED');
});

test('health lists only garments that have a photo', async () => {
  const r = await handle({ method: 'GET', query: {}, env: { CLOTHSY_API_KEY: 'k' }, origin: base.origin });
  assert.equal(r.json.connected, true);
  assert.deepEqual(r.json.garmentsWithPhotos, GARMENTS.filter((g) => g.file).map((g) => g.id));
});

test('no consent is refused before anything is uploaded', async () => {
  const r = await post({ consent: '0' });
  assert.deepEqual([r.status, r.json.code], [403, 'CONSENT_REQUIRED']);
});

test('a bad idempotency key is refused', async () => {
  const r = await post({ key: 'short' });
  assert.deepEqual([r.status, r.json.code], [400, 'MISSING_IDEMPOTENCY_KEY']);
});

test('an unknown garment is refused', async () => {
  const r = await post({ garment: 'hat' });
  assert.deepEqual([r.status, r.json.code], [400, 'UNKNOWN_GARMENT']);
});

test('a garment with no photo yet says so', async (t) => {
  GARMENTS.push({ id: 'no-photo', title: 'No photo', kind: 'top', file: null });
  t.after(() => GARMENTS.pop());
  const r = await post({ garment: 'no-photo' });
  assert.deepEqual([r.status, r.json.code], [503, 'NO_GARMENT_PHOTO']);
});

test('polling passes status through and never leaks other fields', async () => {
  const api = { getTryon: async (key, id) => ({ id, status: 'pending', resultUrl: null, secret: 'x' }) };
  const r = await handle({ method: 'GET', query: { id: 'abc' }, env: { CLOTHSY_API_KEY: 'k' }, origin: base.origin }, api);
  assert.deepEqual(r.json, { id: 'abc', status: 'pending', resultUrl: null, message: undefined });
});
