import { useEffect, useRef, useState } from 'react';
import faceModel from './models/face.tflite?url';
import wasmLoader from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js?url';
import wasmBinary from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm?url';

const SAY = {
  IMAGE_REJECTED: 'The try-on service will not use that photo. Try another one.', GARMENT_REJECTED: 'The try-on service will not use that piece. Try another one.',
  INSUFFICIENT_CREDITS: 'The live try-ons are used up. The eight pieces on the rail still work.', TOO_MANY: 'That is the limit for one visitor. Try again in ten minutes.',
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Re-drawn as a JPEG no longer than 1600 px. That also drops the camera's notes, such as where it was taken.
async function shrink(file) {
  const im = await createImageBitmap(file).catch(() => { throw new Error('That file is not a picture this browser can open. Use a JPEG or PNG.'); });
  if (Math.min(im.width, im.height) < 200) throw new Error('That picture is too small. Use one at least 200 pixels wide.');
  const s = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); return c;
}
// Looks for a face on the visitor's own device, before anything is sent.
async function hasPerson(canvas) {
  const { FaceDetector } = await import('@mediapipe/tasks-vision');
  const d = await FaceDetector.createFromOptions({ wasmLoaderPath: wasmLoader, wasmBinaryPath: wasmBinary }, { baseOptions: { modelAssetPath: faceModel, delegate: 'CPU' }, runningMode: 'IMAGE', minDetectionConfidence: 0.5 });
  const n = d.detect(canvas).detections.length; d.close(); return n > 0;
}

export default function Yours({ show, close, at, done, spent }) {
  const box = useRef(null), [agree, setAgree] = useState(false), [error, setError] = useState(''), [busy, setBusy] = useState(null), alive = useRef(true);
  useEffect(() => { if (show && !box.current.open) box.current.showModal(); if (!show && box.current.open) box.current.close(); }, [show]);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  async function go(file) {
    if (!file) return; setError(''); let tick;
    try {
      setBusy('Looking at your photo'); const c = await shrink(file);
      if (await hasPerson(c)) throw new Error('There is a face in that photo. Use one with only the garment in it. Nothing was sent.');
      const jpeg = (q) => new Promise((r) => c.toBlob(r, 'image/jpeg', q)); let body = await jpeg(0.9); if (body.size > 3.9e6) body = await jpeg(0.6);
      const t0 = Date.now();
      tick = setInterval(() => setBusy(`Putting it on. ${Math.round((Date.now() - t0) / 1000)} s`), 500);
      const ask = async (path, init) => { const r = await fetch(at(path), init), j = await r.json().catch(() => ({})); if (!r.ok) { if (j.code === 'INSUFFICIENT_CREDITS') setTimeout(spent, 6000); throw new Error(SAY[j.code] ?? 'The try-on did not start. Try again in a minute.'); } return j; };
      const { id } = await ask('api/tryon?agree=1', { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body });
      for (;;) {
        await wait(2500); if (!alive.current) return; const r = await ask(`api/tryon?id=${encodeURIComponent(id)}`);
        if (r.status === 'success') { done({ url: r.resultUrl, seconds: ((Date.now() - t0) / 1000).toFixed(1) }); break; }
        if (r.status === 'failed') throw new Error('The try-on did not finish. Try another photo.');
        if (Date.now() - t0 > 180000) throw new Error('It took over three minutes, so I stopped waiting. Try again later.');
      }
    } catch (e) { setError(e.message); } finally { clearInterval(tick); setBusy(null); }
  }
  return (
    <dialog ref={box} onClose={close} aria-labelledby="yours">
      <h2 id="yours">Try a garment photo of yours</h2>
      <p>One garment, with nobody in the picture. It goes on the made-up woman, sitting down.</p>
      <label className="agree"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /> <span>I have the right to use this photo and nobody is in it. Clothsy, the try-on service, keeps it and the result for 90 days and trains its AI on them.</span></label>
      {busy ? <p className="busy" role="status">{busy}</p> : <label className={`choose ${agree ? '' : 'off'}`}>Choose a photo<input type="file" accept="image/jpeg,image/png,image/webp" disabled={!agree} onChange={(e) => { go(e.target.files[0]); e.target.value = ''; }} /></label>}
      {error && <p className="error" role="alert">{error}</p>}
      <button className="quiet" onClick={close}>Close</button>
    </dialog>
  );
}
