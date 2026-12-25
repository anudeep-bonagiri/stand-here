import { useEffect, useRef, useState } from 'react';
import { GARMENTS } from './garments.js';
import { NOTES, SOURCES } from './notes.js';
import scores from '../data/scores.json';
import Results from './Results.jsx';
import Yours from './Yours.jsx';

export const at = (p) => import.meta.env.BASE_URL + p;
const look = (id, pose) => at(`looks/ada-${pose}--${id}.jpg`);
const seconds = (id, pose) => scores.rows.find((r) => r.garment === id && r.pose === pose).seconds;

function Note({ note, brief, piece }) {
  const s = SOURCES[note.from], words = note.said.join(' ... ');
  return (
    <figure className="note">
      {piece && <div className="spot"><img src={look(piece.id, 'seated')} alt={`Close-up of the ${piece.noun} on the made-up person, seated. AI-generated.`} loading="lazy" style={{ '--x': note.spot[0], '--y': note.spot[1] }} /></div>}
      <figcaption>{note.check}</figcaption>
      <blockquote>{s.reported ? words : `\u201c${words}\u201d`}</blockquote>
      <a href={s.url} target="_blank" rel="noopener noreferrer">{brief ? s.short : s.who}</a>
    </figure>
  );
}

export default function App() {
  const [id, setId] = useState(GARMENTS[0].id), [seated, setSeated] = useState(false), [open, setOpen] = useState(false), [asking, setAsking] = useState(false), [mine, setMine] = useState(null);
  const g = GARMENTS.find((x) => x.id === id), top = useRef(null), shown = mine ?? null, notes = NOTES[id];

  // Fetch the other half of the pair early, so sitting down never waits.
  useEffect(() => { for (const pose of ['seated', 'standing']) new Image().src = look(id, pose); }, [id]);
  useEffect(() => { fetch(at('api/tryon')).then((r) => (r.ok && /json/.test(r.headers.get('content-type')) ? r.json() : null)).then((j) => setOpen(Boolean(j?.open)), () => {}); }, []);

  const pick = (x) => { setMine(null); setId(x); };
  const press = () => { if (mine) { setMine(null); setSeated(false); } else setSeated(!seated); };
  const sitting = seated || Boolean(shown), who = 'made-up woman of about 48 with short greying hair';
  const alt = (pose) => `AI-generated try-on. A ${who} ${pose === 'seated' ? 'sitting in a black manual wheelchair' : 'standing'}, wearing the ${g.title.toLowerCase()}.`;

  return (
    <main style={{ '--piece': shown ? '#1d1a15' : g.colour, '--on': shown ? '#fff' : g.on }}>
      <div className={`stage ${sitting ? 'sat' : ''}`} ref={top}>
        <div className="room" aria-hidden="true">{['standing', 'seated'].map((p) => <span key={p} className={p} style={Object.fromEntries(['left', 'right', 'top'].map((s) => [`--${s}`, `url(${at(`room/${s}-${p}.jpg`)})`]))} />)}</div>
        <div className="photo">
          {['standing', 'seated'].map((p) => <img key={p} className={p} src={look(id, p)} alt={(p === 'seated') === sitting && !shown ? alt(p) : ''} aria-hidden={(p === 'seated') !== sitting || Boolean(shown)} width="1194" height="1600" fetchPriority={p === 'standing' ? 'high' : 'low'} />)}
          {shown && <img className="yours" src={shown.url} alt={`AI-generated try-on. The same ${who}, sitting in a black manual wheelchair, wearing the garment from your photo.`} />}
        </div>
        <p className="made">Made-up person. AI-generated try-on, made in {shown ? shown.seconds : seconds(id, sitting ? 'seated' : 'standing')} s.</p>
        <header>
          <p className="name">Have a Seat</p>
          <h1>{sitting ? (shown ? 'Your garment, sitting down.' : `The same ${g.noun}, sitting down.`) : 'Shops show clothes on people standing up.'}</h1>
        </header>
        <div className="act">
          <button className="sit" onClick={press} aria-pressed={sitting && !shown}>{shown ? 'Take it off' : sitting ? 'Stand up' : 'Sit down'}</button>
          <div className="say" aria-live="polite">
            {sitting && !shown ? <Note note={notes[0]} brief /> : <p className="piece">{shown ? 'From your photo' : g.title}</p>}
            <p className="look">This shows the look, not the fit.</p>
          </div>
        </div>
        <div className="rail" data-sample role="group" aria-label="Pick a piece">
          <div className="bar" aria-hidden="true" />
          {GARMENTS.map((x) => (
            <button key={x.id} className={`hung ${x.kind}`} aria-pressed={x.id === id && !shown} aria-label={x.title} onClick={() => pick(x.id)}>
              <svg viewBox="0 0 60 26" aria-hidden="true"><path d="M30 12V8.5a4 4 0 1 0-4-4M30 12 5 23h50z" /></svg>
              <img src={at(`rail/${x.id}.webp`)} alt="" />
            </button>))}
          {open && <button className="hung add" aria-label="Try a garment photo of yours" onClick={() => setAsking(true)}><svg viewBox="0 0 60 26" aria-hidden="true"><path d="M30 12V8.5a4 4 0 1 0-4-4M30 12 5 23h50z" /></svg><span>Yours</span></button>}
        </div>
      </div>
      {open && <Yours show={asking} close={() => setAsking(false)} at={at} done={(r) => { setMine(r); setAsking(false); top.current.scrollIntoView(); }} spent={() => setOpen(false)} />}
      {!shown && <section className="checks">
        <h2>Before you buy {g.noun === 'trousers' ? 'trousers' : `a ${g.noun}`} like this</h2>
        <div className="pair">{notes.map((n) => <Note key={n.check} note={n} piece={g} />)}</div>
        <p className="tag">Made-up person. AI-generated try-on. The words are from real people, each linked to its page.</p>
      </section>}
      <Results at={at} />
      <section className="made-how">
        <h2>How it was made</h2>
        <p>The woman does not exist. I made her with an image model, standing and seated. No wheelchair user has tested this page yet. The quotes are from people who wrote or spoke in public.</p>
        <p><a href="https://clothsyai.fabricvton.com/docs/api" target="_blank" rel="noopener noreferrer">Clothsy</a> put every piece on her, once standing and once seated. The eight pieces are museum photos in the public domain, from the <a href={g.page} target="_blank" rel="noopener noreferrer">Smithsonian National Museum of African American History and Culture</a>.</p>
      </section>
    </main>
  );
}
