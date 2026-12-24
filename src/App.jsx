import { useEffect, useRef, useState } from 'react';
import { GARMENTS } from './garments.js';
import { runGate, measureLight, createShutter, shrinkSize } from './gate/checks.js';
import { loadPose } from './pose.js';

const MAX_LIVE = 3; // live try-ons per visit, so one visitor cannot drain the credits
const CHECK_NAMES = { onePerson: 'One person', frame: 'In frame', arms: 'Arms clear', light: 'Even light' };

function newKey() {
  return (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}-key`);
}

export default function App() {
  const [garment, setGarment] = useState(GARMENTS[0]);
  const [consent, setConsent] = useState(false);
  const [server, setServer] = useState(null); // { connected, garmentsWithPhotos } or { down: true }
  const [phase, setPhase] = useState('idle'); // idle, loading, live, shot, error
  const [gate, setGate] = useState(null);
  const [hold, setHold] = useState(0);
  const [fps, setFps] = useState(null);
  const [shot, setShot] = useState(null);
  const [tryon, setTryon] = useState(null);
  const [error, setError] = useState('');
  const [slider, setSlider] = useState(50);

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(0);
  const garmentRef = useRef(garment);
  garmentRef.current = garment;

  useEffect(() => {
    fetch('/api/tryon').then((r) => r.json()).then(setServer).catch(() => setServer({ down: true }));
    return stopCamera;
  }, []);

  function stopCamera() {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }

  async function start() {
    setPhase('loading'); setError(''); setShot(null); setTryon(null); setGate(null); setHold(0);
    try {
      // Camera and model load together.
      const [stream, pose] = await Promise.all([
        navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: 'user', width: { ideal: 1080 }, height: { ideal: 1920 } },
        }),
        loadPose(),
      ]);
      streamRef.current = stream;
      const video = videoRef.current;
      video.srcObject = stream;
      await video.play();
      setPhase('live');
      loop(video, pose);
    } catch (e) {
      stopCamera();
      setError(e?.name === 'NotAllowedError'
        ? 'The camera was blocked. Allow the camera for this page and try again.'
        : `Could not start: ${e?.message ?? e}`);
      setPhase('error');
    }
  }

  function loop(video, pose) {
    const shutter = createShutter();
    const small = document.createElement('canvas');
    const ctx = small.getContext('2d', { willReadFrequently: true });
    let frames = 0, fpsFrom = performance.now(), lastTime = -1;

    const tick = () => {
      const now = performance.now();
      if (video.readyState >= 2 && video.currentTime !== lastTime) {
        lastTime = video.currentTime;
        const res = pose.detectForVideo(video, now);
        small.width = 96;
        small.height = Math.round(96 * video.videoHeight / video.videoWidth) || 128;
        ctx.drawImage(video, 0, 0, small.width, small.height);
        const px = ctx.getImageData(0, 0, small.width, small.height);
        const light = measureLight(px.data, small.width, small.height, 2);
        const g = runGate({ poses: res.landmarks, light, kind: garmentRef.current.kind });
        const fire = shutter.update(g.ok, now);
        setGate(g);
        setHold(shutter.progress(now));
        frames++;
        if (now - fpsFrom >= 1000) { setFps(Math.round(frames * 1000 / (now - fpsFrom))); frames = 0; fpsFrom = now; }
        if (fire) { capture(video, now); return; }
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }

  // Shutter: shrink on the phone, then start the try-on in the same instant.
  async function capture(video, firedAt) {
    const size = shrinkSize(video.videoWidth, video.videoHeight);
    const canvas = document.createElement('canvas');
    canvas.width = size.width; canvas.height = size.height;
    canvas.getContext('2d').drawImage(video, 0, 0, size.width, size.height);
    stopCamera();
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.9));
    const shrinkMs = Math.round(performance.now() - firedAt);
    const g = garmentRef.current;
    setShot({ url: URL.createObjectURL(blob), ...size, kb: Math.round(blob.size / 1024), shrinkMs, garment: g });
    setPhase('shot');
    send(blob, g, firedAt);
  }

  async function send(blob, g, firedAt) {
    const secs = () => (performance.now() - firedAt) / 1000;
    if (!server?.connected) {
      setTryon({ state: 'off', say: 'Clothsy is not connected yet. Your photo stayed on this phone and nothing was sent.' });
      return;
    }
    if (!server.garmentsWithPhotos.includes(g.id)) {
      setTryon({ state: 'off', say: 'This garment has no photo yet, so there is nothing to try on. Your photo was not sent.' });
      return;
    }
    const used = Number(sessionStorage.getItem('live') ?? 0);
    if (used >= MAX_LIVE) {
      setTryon({ state: 'off', say: `This visit has used its ${MAX_LIVE} live try-ons. Your photo was not sent.` });
      return;
    }
    sessionStorage.setItem('live', String(used + 1));
    setTryon({ state: 'waiting', secs: 0 });
    const timer = setInterval(() => setTryon((t) => (t?.state === 'waiting' ? { ...t, secs: secs() } : t)), 100);
    try {
      const q = new URLSearchParams({ garment: g.id, consent: '1', key: newKey() });
      const res = await fetch(`/api/tryon?${q}`, { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: blob });
      const started = await res.json();
      if (!res.ok) throw new Error(started.error ?? `HTTP ${res.status}`);
      for (;;) {
        await new Promise((r) => setTimeout(r, 2500));
        const t = await (await fetch(`/api/tryon?id=${encodeURIComponent(started.id)}`)).json();
        if (t.status === 'success') { setTryon({ state: 'done', secs: secs(), resultUrl: t.resultUrl }); break; }
        if (t.status === 'failed' || t.error) throw new Error(t.message ?? t.error ?? 'The try-on failed.');
        if (secs() > 180) throw new Error('The try-on did not finish in 3 minutes.');
      }
    } catch (e) {
      setTryon({ state: 'failed', secs: secs(), say: String(e.message ?? e) });
    } finally {
      clearInterval(timer);
    }
  }

  const live = phase === 'live';
  const green = live && gate?.ok;
  const connection = server === null ? 'Checking the try-on service'
    : server.down ? 'Try-on: not connected (no server route here)'
    : server.connected ? 'Try-on: connected to Clothsy'
    : 'Try-on: not connected (no Clothsy key on the server yet)';

  return (
    <main>
      <header>
        <h1>Stand Here</h1>
        <p className={`conn ${server?.connected ? 'on' : 'off'}`}>{connection}</p>
      </header>

      <section className="shop" aria-label="Pick a piece">
        {GARMENTS.map((g) => (
          <button key={g.id} className={g.id === garment.id ? 'piece picked' : 'piece'}
            onClick={() => setGarment(g)} disabled={phase === 'loading'}>
            <span className="thumb">
              {g.file ? <img src={`/garments/${g.file}`} alt="" /> : <em>no photo yet</em>}
            </span>
            {g.title}
          </button>
        ))}
      </section>

      <section className={`stage ${green ? 'green' : live ? 'red' : ''}`}>
        <video ref={videoRef} playsInline muted className={live ? 'show' : ''} />
        {live && <Outline kind={garment.kind} />}
        {live && (
          <>
            <p className="say" role="status">{gate?.say ?? 'Looking for you'}</p>
            <div className="hold"><i style={{ width: `${hold * 100}%` }} /></div>
            {fps !== null && <p className="fps">{fps} checks a second</p>}
          </>
        )}

        {phase === 'shot' && shot && (
          <div className="result">
            {tryon?.state === 'done' ? (
              <div className="compare">
                <img src={tryon.resultUrl} alt="Try-on result" />
                <img src={shot.url} alt="Your photo" style={{ clipPath: `inset(0 ${100 - slider}% 0 0)` }} />
                <input type="range" min="0" max="100" value={slider} aria-label="Drag to compare with your photo"
                  onChange={(e) => setSlider(Number(e.target.value))} />
              </div>
            ) : <img src={shot.url} alt="Your photo" />}
          </div>
        )}

        {(phase === 'idle' || phase === 'error' || phase === 'loading') && (
          <div className="gatebox">
            <p>The camera takes the photo by itself when you are in frame for a <b>{garment.title.toLowerCase()}</b>,
              alone, arms clear, in even light.</p>
            <label className="consent">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
              <span>I am an adult, this is me, and I agree to my photo being sent to Clothsy AI to make a try-on picture.</span>
            </label>
            <button className="go" disabled={!consent || phase === 'loading'} onClick={start}>
              {phase === 'loading' ? 'Starting the camera' : 'Start camera'}
            </button>
            {error && <p className="err" role="alert">{error}</p>}
          </div>
        )}
      </section>

      {live && gate && (
        <ul className="checks">
          {Object.entries(CHECK_NAMES).map(([k, name]) => {
            const r = gate.results[k];
            return <li key={k} className={!r ? 'wait' : r.ok ? 'ok' : 'no'}>{name}</li>;
          })}
        </ul>
      )}

      {phase === 'shot' && shot && (
        <section className="after">
          <ul className="strip">
            <li><b>{shot.shrinkMs} ms</b> shutter to shrunk photo</li>
            <li><b>{shot.width} x {shot.height}</b> pixels, {shot.kb} KB</li>
            {tryon?.secs !== undefined && tryon.state !== 'off' && (
              <li><b>{tryon.secs.toFixed(1)} s</b> shutter to {tryon.state === 'done' ? 'picture' : tryon.state === 'failed' ? 'failure' : 'now'}</li>
            )}
          </ul>
          {tryon?.state === 'off' && <p className="off">{tryon.say}</p>}
          {tryon?.state === 'waiting' && <p>Clothsy is making the picture.</p>}
          {tryon?.state === 'failed' && <p className="err">{tryon.say}</p>}
          {tryon?.state === 'done' && <p className="label">AI-generated try-on. A preview of the look, not the fit. Drag to see your own photo.</p>}
          <button className="go" onClick={() => { setPhase('idle'); setShot(null); setTryon(null); }}>Take another</button>
        </section>
      )}
    </main>
  );
}

// The outline shows how much of the body this garment needs in frame.
function Outline({ kind }) {
  const bottom = kind === 'top' ? 62 : 96;
  return (
    <svg className="outline" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <ellipse cx="50" cy="13" rx="7" ry="6" />
      <path d={`M36 24 Q50 19 64 24 L68 50 L62 50 L61 ${bottom} L39 ${bottom} L38 50 L32 50 Z`} />
    </svg>
  );
}
