import { useEffect, useRef, useState } from 'react';
import { PAIRS, MARKS, COLD_BASELINE_SECS, tally } from './proof.js';

// The contact sheet. One black strip, two rows: without the pose check above,
// with it below, the same person and garment in each column.
// Every frame, mark and count is read from src/proof.js. Empty stays empty.

const two = (n) => String(n).padStart(2, '0');

// Grease pencil marks, drawn by hand as paths. Ring for pass, cross for fail.
export function Mark({ ok }) {
  return (
    <svg className={ok ? 'mark ring' : 'mark cross'} viewBox="0 0 24 24" aria-hidden="true">
      {ok
        ? <path d="M13 3.2 C6.5 2.4 2.6 7.4 3.2 12.8 C3.8 18.6 9.2 21.8 14.6 20.4 C20.2 18.9 22.6 12.6 19.6 7.4 C17.8 4.4 13.6 2.6 9.4 4.4" />
        : <path d="M4.6 5.2 C9 9.4 14.4 14.6 19.6 19.2 M19.2 4.4 C14.8 9.2 9.6 14.2 4.4 19.8" />}
    </svg>
  );
}

function Boxes({ marks }) {
  return (
    <ul className="boxes">
      {MARKS.map((name, i) => {
        const v = marks ? marks[i] : null;
        return (
          <li key={name}>
            {v !== null && <Mark ok={v} />}
            <span className="sr">{name}: {v === null ? 'not scored' : v ? 'pass' : 'fail'}</span>
          </li>
        );
      })}
    </ul>
  );
}

function Frame({ shot, label }) {
  const pass = Boolean(shot?.marks && shot.marks.every(Boolean));
  return (
    <div className="cell">
      <div className={`frame ${shot ? '' : 'empty'} ${pass ? 'kept' : ''}`}>
        {shot ? <img src={shot.img} alt={`${label} try-on`} loading="lazy" /> : <span>not shot yet</span>}
      </div>
      <p className="edge">{shot?.secs != null ? `${shot.secs.toFixed(1)} s` : '\u00a0'}</p>
      <Boxes marks={shot?.marks ?? null} />
    </div>
  );
}

// Frame 11: the visitor's own photo. It joins the strip when the shutter fires.
function LiveFrame({ shot, tryon }) {
  const done = tryon?.state === 'done';
  const running = tryon?.state === 'waiting';
  const edge = !tryon ? '\u00a0'
    : tryon.state === 'off' ? 'not sent'
    : tryon.state === 'failed' ? `failed ${tryon.secs.toFixed(1)} s`
    : `${tryon.secs.toFixed(1)} s`;
  return (
    <div className="cell">
      <div className={`frame live ${done ? 'developed' : ''}`}>
        <img src={shot.url} alt="Your photo" />
        {done && <img className="develop" src={tryon.resultUrl} alt="Your try-on" />}
      </div>
      <p className={`edge ${running ? 'running' : ''}`} aria-live="off">
        {edge}
        {COLD_BASELINE_SECS !== null && <i className="notch" title={`Cold upload and wait: ${COLD_BASELINE_SECS} s`} />}
      </p>
      <Boxes marks={null} />
    </div>
  );
}

const rowWords = (r, total) => (r.scored === 0
  ? (r.shot === 0 ? 'not shot yet' : `${r.shot} of ${total} shot, not scored yet`)
  : `${r.pass} of ${r.scored} pass`);

export default function Sheet({ shot, tryon }) {
  const t = tally(PAIRS);
  const strip = useRef(null);
  const [at, setAt] = useState(0);
  const count = PAIRS.length + (shot ? 1 : 0);

  const colAt = (i) => strip.current?.querySelectorAll('.col')[i];
  const go = (i) => {
    const el = strip.current, col = colAt(Math.max(0, Math.min(count - 1, i)));
    if (!el || !col) return;
    const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ left: col.offsetLeft - el.querySelector('.col').offsetLeft, behavior: smooth ? 'smooth' : 'auto' });
  };
  const onScroll = () => {
    const el = strip.current, first = el.querySelector('.col');
    const step = first.getBoundingClientRect().width + parseFloat(getComputedStyle(el.querySelector('.cols')).columnGap || 0);
    setAt(Math.max(0, Math.min(count - 1, Math.round(el.scrollLeft / step))));
  };
  const onKey = (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(at + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(at - 1); }
    if (e.key === 'Home') { e.preventDefault(); go(0); }
    if (e.key === 'End') { e.preventDefault(); go(count - 1); }
  };

  // The new frame slides under the loupe the moment the shutter fires.
  const shotUrl = shot?.url;
  useEffect(() => { if (shotUrl) go(PAIRS.length); }, [shotUrl]); // eslint-disable-line react-hooks/exhaustive-deps

  const mine = shot && at === PAIRS.length;
  const pair = mine ? null : PAIRS[Math.min(at, PAIRS.length - 1)];
  const big = (s, label) => (
    <div className="bigframe">
      {s ? <img src={s.img} alt={`${label}, large`} /> : <span>not shot yet</span>}
      <p>{label}</p>
    </div>
  );

  return (
    <section className="sheet" aria-labelledby="sheet-title">
      <header className="sheet-head">
        <h2 id="sheet-title">Proof sheet</h2>
        <p><span className="num">{two(t.shot)}</span> of <span className="num">{two(t.total * 2)}</span> frames shot</p>
      </header>

      <div className="sheet-body">
        <div className="legend">
          <p className="sheet-what">Ten people and garments, each tried on twice: once from any photo, once from a photo
            the pose check let through. Every frame stays on the sheet and is marked by hand.
            {t.shot === 0 && ' None are shot yet, so there is no pass rate to show.'}</p>
          {t.shot > 0 && (
            <dl>
              <div><dt>Without the pose check</dt><dd>{rowWords(t.ungated, t.total)}</dd></div>
              <div><dt>With the pose check</dt><dd>{rowWords(t.gated, t.total)}</dd></div>
            </dl>
          )}
          <p className="key">
            Four boxes under each frame: {MARKS.join(', ').toLowerCase()}.
            <span><Mark ok /> pass</span><span><Mark ok={false} /> fail</span>
          </p>
        </div>

        <div className="reel">
          <div className="under" aria-live="polite">
            <p className="under-n">
              <button type="button" onClick={() => go(at - 1)} disabled={at === 0} aria-label="Pair before">&larr;</button>
              <span className="num">{two(at + 1)}</span>
              <button type="button" onClick={() => go(at + 1)} disabled={at === count - 1} aria-label="Next pair">&rarr;</button>
            </p>
            {mine ? (
              <p className="under-words">
                Your frame.{' '}
                {!tryon ? 'Shrinking the photo.'
                  : tryon.state === 'off' ? 'Not sent, so no try-on to show.'
                  : tryon.state === 'waiting' ? 'Clothsy is making the picture.'
                  : tryon.state === 'failed' ? 'The try-on failed.'
                  : `Shutter to picture in ${tryon.secs.toFixed(1)} seconds.`}
              </p>
            ) : pair.ungated || pair.gated ? (
              <div className="under-pair">{big(pair.ungated, 'Without the pose check')}{big(pair.gated, 'With the pose check')}</div>
            ) : (
              <p className="under-words">Pair {pair.n} of {PAIRS.length} is not shot yet. Slide the strip to see the others.</p>
            )}
          </div>

          <p className="rows">Top row: no pose check. Bottom row: pose check.</p>
          <div className="strip-wrap">
            <div className="strip" ref={strip} tabIndex={0} role="group" onScroll={onScroll} onKeyDown={onKey}
              aria-label="Contact sheet. Use the left and right arrow keys to move the loupe.">
              <div className="cols">
                {PAIRS.map((p) => (
                  <div className="col" key={p.n}>
                    <p className="edge n">{two(p.n)}</p>
                    <Frame shot={p.ungated} label={`Pair ${p.n} without the pose check`} />
                    <Frame shot={p.gated} label={`Pair ${p.n} with the pose check`} />
                  </div>
                ))}
                {shot && (
                  <div className="col mine" key={shot.url}>
                    <p className="edge n">{two(PAIRS.length + 1)}</p>
                    <div className="cell">
                      <div className="frame empty"><span>pose check was on</span></div>
                      <p className="edge">{'\u00a0'}</p>
                      <Boxes marks={null} />
                    </div>
                    <LiveFrame shot={shot} tryon={tryon} />
                  </div>
                )}
              </div>
            </div>
            <i className="loupe" aria-hidden="true" />
          </div>
        </div>
      </div>
    </section>
  );
}
