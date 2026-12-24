// Spike part 1, the half that needs no camera and no phone: load the real
// PoseLandmarker (numPoses 2, VIDEO mode) in headless Chrome on this Mac,
// run it on MediaPipe's own public test photos, and run the gate on what
// the model returns. It does NOT measure a phone. The phone run is the owner's.
import http from 'node:http';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PHOTOS = {
  '/img/person.jpg': 'https://storage.googleapis.com/mediapipe-assets/pose.jpg',
  '/img/noperson.jpg': 'https://storage.googleapis.com/mediapipe-assets/burger.jpg',
};
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm' };

let finish;
const result = new Promise((r) => { finish = r; });
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/result') {
      let body = ''; for await (const c of req) body += c;
      res.end('ok'); finish(JSON.parse(body)); return;
    }
    if (PHOTOS[url.pathname]) {
      // Photos are fetched into memory for this run and never written to disk.
      const r = await fetch(PHOTOS[url.pathname]);
      res.writeHead(r.status, { 'content-type': 'image/jpeg' });
      res.end(Buffer.from(await r.arrayBuffer())); return;
    }
    const file = path.join(root, path.normalize(url.pathname));
    if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
    const bytes = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
    res.end(bytes);
  } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const profile = await mkdtemp(path.join(tmpdir(), 'stand-here-pose-'));
const chrome = spawn(CHROME, [
  '--headless=new', '--no-first-run', '--no-default-browser-check', '--mute-audio',
  `--user-data-dir=${profile}`, `http://127.0.0.1:${port}/spike/pose.html`,
], { stdio: 'ignore' });

const timeout = new Promise((r) => setTimeout(() => r({ ok: false, error: 'no answer from the page in 90 s' }), 90000));
const out = await Promise.race([result, timeout]);
chrome.kill();
server.close();
await new Promise((r) => setTimeout(r, 500));
await rm(profile, { recursive: true, force: true }).catch(() => {});

console.log('PoseLandmarker lite, numPoses 2, VIDEO mode, CPU, headless Chrome on this Mac. Still photos, no camera.');
if (!out.ok) { console.log(`FAIL: ${out.error}`); process.exit(1); }
console.log(`model and wasm loaded in ${out.loadMs} ms`);
for (const s of out.steps) {
  console.log(`\n${s.name} (${s.size})`);
  console.log(`  poses found: ${s.poses}   median ${s.medianMs} ms per frame (${(1000 / s.medianMs).toFixed(0)} frames per second)   brightness ${s.light}`);
  if (s.visibility) console.log(`  visibility: ${JSON.stringify(s.visibility)}`);
  console.log(`  gate for a top: ${s.gate_top}`);
  console.log(`  gate for a long piece: ${s.gate_long}`);
}
const [one, two, none] = out.steps;
const pass = one.poses === 1 && two.poses === 2 && none.poses === 0;
console.log(`\nResult: ${pass ? 'PASS' : 'FAIL'}. Expected 1, 2 and 0 poses, got ${one.poses}, ${two.poses} and ${none.poses}.`);
console.log('Not measured here: speed on a phone browser, a live camera, covered wrists and hips.');
process.exit(pass ? 0 : 1);
