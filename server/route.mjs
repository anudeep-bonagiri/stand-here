// The one server route, as a plain function so it runs the same on Vercel, in Vite and in tests.
// It puts a visitor's garment photo on the made-up seated person. No photo of a person is ever taken in.
// The Clothsy key lives only here.
import { createHash } from 'node:crypto';
import * as clothsy from './clothsy.mjs';

const MAX_BYTES = 4 * 1024 * 1024; // Clothsy's limit for one picture
export const PERSON = 'people/ada-seated.jpg';
const fail = (status, code, error) => ({ status, json: { code, error } });
let person = null, credits = null; // { imageId, expires }, { left, at }

export function forget() { person = null; credits = null; } // for the tests

async function personImage(key, origin, api, get) {
  if (person && person.expires > Date.now()) return person.imageId;
  const res = await get(`${origin}/${PERSON}`);
  if (!res.ok) throw new clothsy.ClothsyError(500, 'PERSON_FILE_MISSING', 'The picture of the made-up person did not load');
  const up = await api.uploadImage(key, Buffer.from(await res.arrayBuffer()), 'image/jpeg');
  person = { imageId: up.id, expires: Date.parse(up.expiresAt) - 60000 };
  return up.id;
}
async function creditsLeft(key, api) {
  if (!credits || Date.now() - credits.at > 60000) credits = { left: (await api.account(key)).credits, at: Date.now() };
  return credits.left;
}

export async function handle({ method, query, body, env, origin }, api = clothsy, get = fetch) {
  const key = env.CLOTHSY_API_KEY, keep = Number(env.CREDITS_TO_KEEP ?? 0); // credits held back, for a demo or a recording
  try {
    if (method === 'GET' && !query.id) return { status: 200, json: { open: Boolean(key) && (await creditsLeft(key, api).catch(() => 0)) > keep } };
    if (!key) return fail(503, 'CLOSED', 'Live try-ons are closed.');
    if (method === 'GET') {
      const t = await api.getTryon(key, query.id);
      return { status: 200, json: { status: t.status, resultUrl: t.resultUrl ?? null } };
    }
    if (method !== 'POST') return fail(405, 'METHOD_NOT_ALLOWED', 'Use GET or POST.');
    if (query.agree !== '1') return fail(403, 'CONSENT_REQUIRED', 'Tick the box first.');
    if (!body?.length) return fail(400, 'NO_PHOTO', 'Send the garment photo as the request body.');
    if (body.length > MAX_BYTES) return fail(413, 'IMAGE_TOO_LARGE', 'The photo is over 4 MB.');
    const jpeg = body[0] === 0xff && body[1] === 0xd8, png = body[0] === 0x89 && body[1] === 0x50;
    if (!jpeg && !png) return fail(400, 'UNSUPPORTED_IMAGE', 'Send a JPEG or PNG.');
    if ((await creditsLeft(key, api)) <= keep) return fail(402, 'INSUFFICIENT_CREDITS', 'The live try-ons are used up.');
    const [personId, garment] = await Promise.all([personImage(key, origin, api, get), api.uploadImage(key, body, jpeg ? 'image/jpeg' : 'image/png')]);
    // The key comes from the photo itself, so the same photo sent twice is the same try-on and is paid for once.
    const started = await api.startTryon(key, { person: { imageId: personId }, garment: { imageId: garment.id }, idempotencyKey: createHash('sha256').update(PERSON).update(body).digest('hex').slice(0, 40) });
    credits = null;
    return { status: 202, json: { id: started.id } };
  } catch (e) {
    if (e instanceof clothsy.ClothsyError) return { status: e.status, json: { code: e.code, error: e.message, retryAfter: e.retryAfter } }; // Clothsy's own words, never the key
    return fail(500, 'INTERNAL_ERROR', 'The server hit an error.');
  }
}

// A simple per-visitor limit kept in memory, so one person cannot use up the try-ons.
// Each server copy counts on its own: the credit balance is the real limit.
export function makeLimiter(max, windowMs = 10 * 60 * 1000) {
  const seen = new Map();
  return (who, now = Date.now()) => {
    for (const [k, t] of seen) if (now - t[t.length - 1] >= windowMs) seen.delete(k);
    const times = (seen.get(who) ?? []).filter((t) => now - t < windowMs);
    if (times.length >= max) return false;
    seen.set(who, [...times, now]);
    return true;
  };
}
const allowed = makeLimiter(2);

// Adapter for Node (req, res): Vercel functions and Vite.
export async function nodeHandler(req, res) {
  const send = (status, json) => { res.statusCode = status; res.setHeader('content-type', 'application/json'); res.setHeader('cache-control', 'no-store'); res.end(JSON.stringify(json)); };
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (req.method === 'POST' && process.env.VERCEL && !allowed(req.headers['x-real-ip'] ?? 'unknown')) return send(429, { code: 'TOO_MANY', error: 'Two live try-ons in ten minutes is the limit.' });
  let body = null;
  if (req.method === 'POST') {
    if (Buffer.isBuffer(req.body)) body = req.body;
    else { const chunks = []; let n = 0; for await (const c of req) { n += c.length; if (n > MAX_BYTES + 1024) return send(413, { code: 'IMAGE_TOO_LARGE', error: 'The photo is over 4 MB.' }); chunks.push(c); } body = Buffer.concat(chunks); }
  }
  const out = await handle({ method: req.method, query: Object.fromEntries(url.searchParams), body, env: process.env, origin: `${req.headers['x-forwarded-proto'] ?? 'http'}://${req.headers.host}` });
  send(out.status, out.json);
}
