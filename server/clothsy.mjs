// Clothsy AI try-on API client. Server only: the key must never reach a browser.
// Fields and limits come from https://clothsyai.fabricvton.com/docs/api
import { randomUUID } from 'node:crypto';

export const BASE = 'https://api.clothsyai.fabricvton.com/api/v1';

export class ClothsyError extends Error {
  constructor(status, code, message, retryAfter) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

async function call(key, path, init = {}) {
  const res = await fetch(BASE + path, {
    ...init,
    headers: { Authorization: `Bearer ${key}`, ...(init.headers ?? {}) },
  });
  let body = null;
  try { body = await res.json(); } catch { /* not JSON */ }
  if (!res.ok) {
    throw new ClothsyError(
      res.status,
      body?.code ?? 'UNKNOWN',
      body?.error ?? `HTTP ${res.status}`,
      Number(res.headers.get('retry-after')) || undefined,
    );
  }
  return body;
}

// GET /account. Free. Returns { credits, scope }.
export function account(key) {
  return call(key, '/account');
}

// POST /images. Free. JPEG or PNG up to 4 MB. Returns { id, expiresAt }.
export function uploadImage(key, bytes, contentType = 'image/jpeg') {
  const form = new FormData();
  const ext = contentType === 'image/png' ? 'png' : 'jpg';
  form.append('file', new Blob([bytes], { type: contentType }), `photo.${ext}`);
  return call(key, '/images', { method: 'POST', body: form });
}

// POST /tryons. Returns { id, status: "pending", pollUrl } straight away.
// person and garment are each { imageId } or { url }.
// The same idempotencyKey returns the same try-on and never charges twice.
export function startTryon(key, { person, garment, title, idempotencyKey = randomUUID() }) {
  const body = { consent: true };
  if (person.imageId) body.personImageId = person.imageId; else body.personImageUrl = person.url;
  if (garment.imageId) body.garmentImageId = garment.imageId; else body.garmentImageUrl = garment.url;
  if (title) body.title = title.slice(0, 120);
  return call(key, '/tryons', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey },
    body: JSON.stringify(body),
  });
}

// GET /tryons/{id}. Returns { id, status, resultUrl, message? }.
export function getTryon(key, id) {
  return call(key, `/tryons/${encodeURIComponent(id)}`);
}

// Poll until success or failed. Docs say every 2 to 3 seconds.
export async function waitForTryon(key, id, { everyMs = 2500, giveUpMs = 180000 } = {}) {
  const t0 = Date.now();
  for (;;) {
    const t = await getTryon(key, id);
    if (t.status === 'success' || t.status === 'failed') return t;
    if (Date.now() - t0 > giveUpMs) throw new ClothsyError(504, 'GAVE_UP', 'Try-on did not finish in time');
    await new Promise((r) => setTimeout(r, everyMs));
  }
}
