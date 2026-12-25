// Passes only when a stranger can do what the README says: the public repo is this commit, and a fresh clone
// installs, passes the tests, builds, and serves the page with no key. Works in a temporary folder and removes it.
import { execFileSync, spawn } from 'node:child_process';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
const sh = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, CLOTHSY_API_KEY: '' } }).toString();
const bad = [], ok = [], dir = await mkdtemp(path.join(tmpdir(), 'stranger-')); let server;
try {
  const head = sh('git', ['rev-parse', 'HEAD']).trim(), remote = (() => { try { return sh('git', ['ls-remote', 'origin', 'HEAD']).split(/\s/)[0]; } catch { return 'unreachable'; } })();
  (remote === head ? ok : bad).push(`public repo: expected ${head.slice(0, 7)}, saw ${remote.slice(0, 11)}`);
  const readme = await readFile('README.md', 'utf8'); for (const c of ['npm install', 'npm run dev', 'npm test']) if (!readme.includes(c)) bad.push(`README does not say "${c}"`);
  sh('git', ['clone', '-q', '.', dir]); const t = Date.now(); sh('npm', ['install', '--no-audit', '--no-fund'], dir);
  const tests = (() => { try { return sh('npm', ['test'], dir); } catch (e) { return String(e.stdout); } })(), pass = /# pass (\d+)/.exec(tests)?.[1], fail = /# fail (\d+)/.exec(tests)?.[1];
  (fail === '0' && Number(pass) > 0 ? ok : bad).push(`npm test in the clone: ${pass} pass, ${fail} fail`);
  sh('npx', ['vite', 'build'], dir); const port = 4600 + Math.floor(Math.random() * 300);
  server = spawn('npx', ['vite', 'preview', '--port', String(port), '--strictPort'], { cwd: dir, stdio: 'ignore', env: { ...process.env, CLOTHSY_API_KEY: '' } });
  let page = null; for (let i = 0; i < 40 && !page; i++) { await new Promise((r) => setTimeout(r, 250)); page = await fetch(`http://localhost:${port}/`).then((r) => r.text(), () => null); }
  const api = await fetch(`http://localhost:${port}/api/tryon`).then((r) => r.json(), () => null), pic = await fetch(`http://localhost:${port}/looks/ada-seated--striped-shirt.jpg`).then((r) => r.status, () => 0);
  (page?.includes('Have a Seat') && api?.open === false && pic === 200 ? ok : bad).push(`no-key page: title ${page?.includes('Have a Seat')}, live route ${JSON.stringify(api)}, picture ${pic}, ${Math.round((Date.now() - t) / 1000)} s from install`);
} catch (e) { bad.push(String(e.stderr || e.message).split('\n')[0]); }
server?.kill(); await rm(dir, { recursive: true, force: true });
console.log(bad.length ? `FAIL: ${bad.join(' | ')} (fine: ${ok.join(' | ') || 'nothing'})` : `ok: ${ok.join(' | ')}`); process.exit(bad.length ? 1 : 0);
