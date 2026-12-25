// Opens src/score/page.html in a headless Chrome of its own, hands it a list of pictures and gives back what it measured.
// The two MediaPipe models (Apache 2.0) are fetched once into node_modules/.cache.
import http from 'node:http';
import { readFile, writeFile, mkdir, mkdtemp, rm, access } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), cache = path.join(root, 'node_modules/.cache/models');
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const MODELS = {
  'segment.tflite': 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite',
  'pose.task': 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task',
};
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.jpg': 'image/jpeg', '.png': 'image/png' };

export async function measure(job, seconds = 300) {
  await mkdir(cache, { recursive: true });
  for (const [name, url] of Object.entries(MODELS)) if (!(await access(path.join(cache, name)).then(() => true, () => false))) await writeFile(path.join(cache, name), Buffer.from(await (await fetch(url)).arrayBuffer()));
  let finish; const result = new Promise((r) => { finish = r; });
  const server = http.createServer(async (req, res) => {
    try {
      const { pathname } = new URL(req.url, 'http://x');
      if (pathname === '/job') return res.end(JSON.stringify(job));
      if (pathname === '/result') { const b = []; for await (const c of req) b.push(c); res.end('ok'); return finish(JSON.parse(Buffer.concat(b))); }
      const file = pathname.startsWith('/models/') ? path.join(cache, path.basename(pathname)) : path.join(root, path.normalize(decodeURIComponent(pathname)));
      if (!file.startsWith(root) || path.basename(file).startsWith('.env')) return res.writeHead(403).end();
      const bytes = await readFile(file); res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }); res.end(bytes);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const profile = await mkdtemp(path.join(tmpdir(), 'have-a-seat-'));
  const chrome = spawn(CHROME, ['--headless=new', '--no-first-run', '--no-default-browser-check', '--mute-audio', `--user-data-dir=${profile}`, `http://127.0.0.1:${server.address().port}/src/score/page.html`], { stdio: 'ignore' });
  let timer; const late = new Promise((r) => { timer = setTimeout(() => r({ ok: false, error: `no answer from the page in ${seconds} s` }), seconds * 1000); });
  const out = await Promise.race([result, late]);
  clearTimeout(timer); chrome.kill(); server.closeAllConnections(); server.close(); await new Promise((r) => setTimeout(r, 400)); await rm(profile, { recursive: true, force: true, maxRetries: 3 }).catch(() => {});
  if (!out.ok) throw new Error(out.error);
  return out.out;
}
