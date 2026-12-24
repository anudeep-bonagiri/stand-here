import { useEffect, useRef, useState } from 'react';
import { GARMENTS } from './garments.js';
import { runGate, measureLight, createShutter, shrinkSize, LIMITS } from './gate/checks.js';
import { loadPose } from './pose.js';
import StandIn from './StandIn.jsx';
import Sheet, { Mark } from './Sheet.jsx';
import { PAIRS, tally } from './proof.js';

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
  const [slider, setSlider] = useState(62); // off centre, so both halves read at once

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(0);
  const garmentRef = useRef(garment);
  garmentRef.current = garment;

  useEffect(() => {
    fetch('/api/tryon').then((r) => r.json()).then(setServer).catch(() => setServer({ down: true }));
    return stopCamera;
  }, []);

  function stop() { stopCamera(); setPhase('idle'); setGate(null); setHold(0); }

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
    // One timer for the counter on the film edge, in real seconds from the shutter.
    let timer = 0;
    const run = () => {
      setTryon((t) => (t?.state === 'waiting' ? { ...t, secs: secs() } : t));
      timer = requestAnimationFrame(run);
    };
    timer = requestAnimationFrame(run);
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
      cancelAnimationFrame(timer);
    }
  }

  const live = phase === 'live';
  const setup = phase === 'idle' || phase === 'error' || phase === 'loading';
  const green = live && gate?.ok;
  const connection = server === null ? 'Checking the try-on service'
    : server.down ? 'Try-on: not connected (no server route here)'
    : server.connected ? 'Try-on: connected to Clothsy'
    : 'Try-on: not connected (no Clothsy key on the server yet)';

  // The headline becomes the measured pass rate only when all ten pairs are scored.
  const proof = tally(PAIRS);
  const headline = proof.complete
    ? `${proof.gated.pass} of ${proof.total} try-ons pass with the pose check. ${proof.ungated.pass} without.`
    : 'We check your pose before you waste a try-on.';

  const shop = (
    <div className="shop" role="group" aria-label="Pick a piece">
      {GARMENTS.map((g) => (
        <button key={g.id} type="button" className={g.id === garment.id ? 'piece picked' : 'piece'}
          aria-pressed={g.id === garment.id} onClick={() => setGarment(g)} disabled={phase === 'loading'}>
          <span className="thumb">
            {g.file ? <img src={`/garments/${g.file}`} alt="" /> : <Piece kind={g.kind} />}
          </span>
          <span className="piece-name">{g.title}</span>
          {!g.file && <em>no photo yet</em>}
        </button>
      ))}
    </div>
  );

  return (
    <main className={`page is-${phase}`}>
      <header className="top">
        <p className="name">Stand Here</p>
        <p className="conn">{server && <Mark ok={Boolean(server.connected)} />}{connection}</p>
      </header>

      <h1>{headline}</h1>

      <section className={`stage ${green ? 'green' : live ? 'wait' : ''}`} aria-label="Camera">
        <video ref={videoRef} playsInline muted className={live ? 'show' : ''} />
        {live && <Outline kind={garment.kind} />}
        {phase !== 'shot' && <StandIn kind={garment.kind} gate={gate} live={live} />}

        {live && (
          <>
            <div className="livebar">
              {shop}
              <button type="button" className="stop" onClick={stop}>Stop camera</button>
            </div>
            <div className="livefoot">
              {fps !== null && <p className="fps"><span className="num">{fps}</span> checks a second</p>}
              {gate && (
                <ul className="checks">
                  {Object.entries(CHECK_NAMES).map(([k, name]) => {
                    const r = gate.results[k];
                    return (
                      <li key={k} className={!r ? 'wait' : r.ok ? 'ok' : 'no'}>
                        <span className="tick">{r && <Mark ok={r.ok} />}</span>{name}
                        <span className="sr">{!r ? ', not checked yet' : r.ok ? ', passed' : ', not yet'}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
              <p className="say" role="status">{gate?.say ?? 'Looking for you'}</p>
              <div className="hold"><i style={{ width: `${hold * 100}%` }} /></div>
            </div>
          </>
        )}

        {phase === 'shot' && shot && (
          <div className="result">
            {tryon?.state === 'done' ? (
              <div className="compare" style={{ '--at': `${slider}%` }}>
                <img src={tryon.resultUrl} alt="Try-on result" />
                <img src={shot.url} alt="Your photo" style={{ clipPath: `inset(0 ${100 - slider}% 0 0)` }} />
                <i className="divider" aria-hidden="true" />
                <span className="tag left">Your photo</span>
                <span className="tag right">Try-on</span>
                <input type="range" min="0" max="100" value={slider} aria-label="Drag to compare with your photo"
                  onChange={(e) => setSlider(Number(e.target.value))} />
              </div>
            ) : <img src={shot.url} alt="Your photo" />}
          </div>
        )}
      </section>

      {setup && (
        <section className="setup" aria-label="Start">
          <p className="line">Stand on the mark. Your phone checks arms, light and framing, takes the photo itself,
            and starts the try-on that instant.</p>
          {shop}
          <label className="consent">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>I am an adult, this is me, and I agree to my photo being sent to Clothsy to make a try-on picture.
              <small>Clothsy is the AI try-on service that makes the picture. It keeps your photo and the result for 90 days and may use them to train its AI.</small></span>
          </label>
          <button type="button" className="go" disabled={!consent || phase === 'loading'} onClick={start}
            title={consent ? undefined : 'Tick the box to start'}>
            {phase === 'loading' ? 'Starting the camera' : consent ? 'Start camera' : 'Tick the box to start'}
          </button>
          {error && <p className="err" role="alert"><Mark ok={false} />{error}</p>}
        </section>
      )}

      {phase === 'shot' && shot && (
        <section className="after" aria-label="Your photo">
          <ul className="facts">
            <li><b className="num">{shot.shrinkMs} ms</b> shutter to shrunk photo</li>
            <li><b className="num">{shot.width} x {shot.height}</b> pixels, <span className="num">{shot.kb} KB</span></li>
            {tryon?.secs !== undefined && tryon.state !== 'off' && (
              <li><b className="num">{tryon.secs.toFixed(1)} s</b> shutter to {tryon.state === 'done' ? 'picture' : tryon.state === 'failed' ? 'failure' : 'now'}</li>
            )}
          </ul>
          {tryon?.state === 'off' && <p className="off">{tryon.say}</p>}
          {tryon?.state === 'waiting' && <p>Clothsy is making the picture.</p>}
          {tryon?.state === 'failed' && <p className="err"><Mark ok={false} />{tryon.say}</p>}
          {tryon?.state === 'done' && <p className="label">AI-generated try-on. A preview of the look, not the fit. Drag to see your own photo.</p>}
          <button type="button" className="go" onClick={() => { setPhase('idle'); setShot(null); setTryon(null); }}>Take another</button>
        </section>
      )}

      <Sheet shot={phase === 'shot' ? shot : null} tryon={tryon} />

      <footer className="more">
        <details>
          <summary>How the check works</summary>
          <p>The camera takes the photo by itself when you are in frame for a <b>{garment.title.toLowerCase()}</b>,
            alone, arms clear, in even light. It waits for {LIMITS.holdMs / 1000} seconds of green first.</p>
          <p>The checks run on this device. The photo is shrunk to 1600 pixels on the long side before it is sent.
            The Clothsy key stays on the server.</p>
          <p>The figure at the top of the page is a drawing, not a person. The same check code reads it, so the words
            beside it are what the camera would say.</p>
          <p>The check limits are starting values. They have not been tested against Clothsy results yet.</p>
        </details>
        <details>
          <summary>Limits and photos of people</summary>
          <p>Each visit can run {MAX_LIVE} live try-ons. After that the photo is not sent.</p>
          <p>Only photos of adults who agreed. The camera will not start until the box is ticked, and the server refuses a request without it.</p>
          <p>A try-on picture is AI-generated. It is a preview of the look, not the fit.</p>
        </details>
        <details>
          <summary>What it is built on</summary>
          <ul>
            <li><a href="https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker" target="_blank" rel="noopener noreferrer">MediaPipe PoseLandmarker</a> finds the body points in the browser.</li>
            <li><a href="https://clothsyai.fabricvton.com/docs/api/" target="_blank" rel="noopener noreferrer">Clothsy try-on API</a> makes the picture.</li>
            <li>The clothes are museum pieces, free to reuse (CC0), from the Smithsonian National Museum of African American History and Culture:{' '}
              {GARMENTS.map((g, i) => <span key={g.id}>{i > 0 && ', '}<a href={g.page} target="_blank" rel="noopener noreferrer">{g.title.toLowerCase()}</a></span>)}.</li>
          </ul>
          <p>Type is Archivo and DM Mono. The drawings are our own.</p>
          <p>The page is light only, on purpose. Neutral grey is the fair ground for judging the colour of a try-on, so there is no dark theme.</p>
        </details>
      </footer>
    </main>
  );
}

// The outline shows how much of the body this garment needs in frame.
// Dashed while a check is open, solid green when every check is met.
function Outline({ kind }) {
  const bottom = kind === 'top' ? 62 : 96;
  const body = `M36 24 Q50 19 64 24 L68 50 L62 50 L61 ${bottom} L39 ${bottom} L38 50 L32 50 Z`;
  return (
    <svg className="outline" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <g className="under"><ellipse cx="50" cy="13" rx="7" ry="6" /><path d={body} /></g>
      <g className="over"><ellipse cx="50" cy="13" rx="7" ry="6" /><path d={body} /></g>
    </svg>
  );
}

// Our own line drawing of each kind of piece, shown until the shop has photos.
function Piece({ kind }) {
  const d = {
    top: 'M17 8 L8 12 L3 22 L10 26 L13 21 L13 44 L35 44 L35 21 L38 26 L45 22 L40 12 L31 8 Q24 14 17 8 Z',
    trousers: 'M12 4 L36 4 L39 46 L28 46 L24 18 L20 46 L9 46 Z M12 9 L36 9',
    long: 'M18 3 L9 7 L3 30 L9 32 L13 18 L10 47 L38 47 L35 18 L39 32 L45 30 L39 7 L30 3 L24 12 Z M24 12 L24 47',
  }[kind];
  return <svg className="glyph" viewBox="0 0 48 50" aria-hidden="true"><path d={d} /></svg>;
}
