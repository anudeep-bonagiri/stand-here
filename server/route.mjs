// The one server route, as a plain function so it runs the same on Vercel,
// in the Vite dev server and in tests. The Clothsy key lives only here.
import * as clothsy from './clothsy.mjs';
import { GARMENTS } from '../src/garments.js';

const MAX_BYTES = 4 * 1024 * 1024; // Clothsy limit per image
const garmentIds = new Map(); // garment id -> { imageId, expires }

const fail = (status, code, error) => ({ status, json: { code, error } });

async function garmentImage(key, garment, origin, api) {
  const hit = garmentIds.get(garment.id);
  if (hit && hit.expires > Date.now()) return hit.imageId;
  const res = await fetch(`${origin}/garments/${garment.file}`);
  if (!res.ok) throw new clothsy.ClothsyError(500, 'GARMENT_FILE_MISSING', `Garment photo ${garment.file} did not load`);
  const type = garment.file.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
  const up = await api.uploadImage(key, Buffer.from(await res.arrayBuffer()), type);
  garmentIds.set(garment.id, { imageId: up.id, expires: Date.parse(up.expiresAt) - 60000 });
  return up.id;
}

export async function handle({ method, query, body, env, origin }, api = clothsy) {
  const key = env.CLOTHSY_API_KEY;
  const ready = GARMENTS.filter((g) => g.file).map((g) => g.id);

  if (method === 'GET' && !query.id) {
    return { status: 200, json: { connected: Boolean(key), garmentsWithPhotos: ready } };
  }
  if (!key) return fail(503, 'NOT_CONNECTED', 'Clothsy is not connected yet. The server has no API key.');

  try {
    if (method === 'GET') {
      const t = await api.getTryon(key, query.id);
      return { status: 200, json: { id: t.id, status: t.status, resultUrl: t.resultUrl ?? null, message: t.message } };
    }
    if (method !== 'POST') return fail(405, 'METHOD_NOT_ALLOWED', 'Use GET or POST.');
    if (query.consent !== '1') return fail(403, 'CONSENT_REQUIRED', 'Tick the consent box first.');
    if (!/^[A-Za-z0-9_-]{8,128}$/.test(query.key ?? '')) return fail(400, 'MISSING_IDEMPOTENCY_KEY', 'Send key with 8 to 128 letters, digits, _ or -.');
    const garment = GARMENTS.find((g) => g.id === query.garment);
    if (!garment) return fail(400, 'UNKNOWN_GARMENT', 'No such garment in the shop.');
    if (!garment.file) return fail(503, 'NO_GARMENT_PHOTO', 'This garment has no photo yet, so there is nothing to try on.');

    // Either a fresh photo in the body, or the id of one uploaded earlier
    // in this visit (used for the pieces started in the background).
    let imageId = query.imageId;
    if (!imageId) {
      if (!body?.length) return fail(400, 'NO_PHOTO', 'Send the photo as the request body.');
      if (body.length > MAX_BYTES) return fail(413, 'IMAGE_TOO_LARGE', 'Photo is over 4 MB.');
    }
    // Shopper upload and garment upload run together, then the try-on starts.
    const [personId, garmentId] = await Promise.all([
      imageId ?? api.uploadImage(key, body, 'image/jpeg').then((u) => u.id),
      garmentImage(key, garment, origin, api),
    ]);
    const started = await api.startTryon(key, {
      person: { imageId: personId }, garment: { imageId: garmentId },
      title: garment.title, idempotencyKey: query.key,
    });
    return { status: 202, json: { id: started.id, status: started.status, imageId: personId } };
  } catch (e) {
    if (e instanceof clothsy.ClothsyError) {
      // Pass Clothsy's own code and words through. Never the key.
      return { status: e.status, json: { code: e.code, error: e.message, retryAfter: e.retryAfter } };
    }
    return fail(500, 'INTERNAL_ERROR', 'The server hit an error.');
  }
}

// Adapter for Node (req, res): Vercel functions and the Vite dev server.
// A simple per-visitor limit kept in memory, so one person cannot use up the try-on credits.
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
const allowed = makeLimiter(6);

export async function nodeHandler(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (req.method === 'POST' && process.env.VERCEL && !allowed(req.headers['x-real-ip'] ?? 'unknown')) {
    res.statusCode = 429;
    res.setHeader('content-type', 'application/json');
    return res.end(JSON.stringify({ code: 'TOO_MANY', error: 'Too many try-ons from this network. Try again in ten minutes.' }));
  }
  let body = null;
  if (req.method === 'POST') {
    if (Buffer.isBuffer(req.body)) body = req.body;
    else { const chunks = []; for await (const c of req) chunks.push(c); body = Buffer.concat(chunks); }
  }
  const proto = req.headers['x-forwarded-proto'] ?? 'http';
  const out = await handle({
    method: req.method, query: Object.fromEntries(url.searchParams), body,
    env: process.env, origin: `${proto}://${req.headers.host}`,
  });
  res.statusCode = out.status;
  res.setHeader('content-type', 'application/json');
  res.setHeader('cache-control', 'no-store');
  res.end(JSON.stringify(out.json));
}
