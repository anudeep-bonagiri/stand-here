import scores from '../data/scores.json';
import { GARMENTS } from './garments.js';

const WORD = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'], MAX = 8, x = (v) => `${(100 * v) / MAX}%`;
const row = (id, pose) => scores.rows.find((r) => r.garment === id && r.pose === pose);
const mean = (pose) => { const l = scores.rows.filter((r) => r.pose === pose); return (l.reduce((s, r) => s + r.colour, 0) / l.length).toFixed(1); };
const { standing: up, seated: down } = scores.summary;

export default function Results({ at }) {
  return (
    <section className="results" id="wrong">
      <h2>How often is it wrong?</h2>
      <p className="lead">I measured all 16 pictures. Standing, the color was off on {WORD[8 - up.colour[0]]} of eight pieces. Seated, it was off on {WORD[8 - down.colour[0]]}. The chair stayed whole every time.</p>
      <table>
        <caption>How far each color moved from the photo of the real piece. Left is better. In the gray part, a different lamp could explain it. Past the line, I call it wrong. The average is {mean('standing')} standing and {mean('seated')} seated.</caption>
        <thead><tr><th scope="col">Piece</th><th scope="col" className="plot"><span className="key"><i className="ring" /> standing</span> <span className="key"><i className="dot" /> seated</span></th><th scope="col">Standing</th><th scope="col">Seated</th></tr></thead>
        <tbody>
          {GARMENTS.map((g) => { const a = row(g.id, 'standing').colour, b = row(g.id, 'seated').colour; return (
            <tr key={g.id}>
              <th scope="row"><div><img src={at(`rail/${g.id}.webp`)} alt="" loading="lazy" width="44" height="44" />{g.title}</div></th>
              <td className="plot" aria-hidden="true"><div className="track"><span className="lamp" style={{ width: x(4.2) }} /><span className="line" style={{ left: x(scores.lines.colour) }} /><span className="link" style={{ left: x(Math.min(a, b)), width: x(Math.abs(a - b)) }} /><i className="ring" style={{ left: x(a) }} title={`Standing ${a}`} /><i className="dot" style={{ left: x(b) }} title={`Seated ${b}`} /></div></td>
              <td>{a.toFixed(1)}</td><td>{b.toFixed(1)}</td>
            </tr>); })}
        </tbody>
      </table>
      <div className="misses">
        <h3>What it got wrong</h3>
        <ul>
          <li>The yellow dress ends at her knees standing and near her ankles seated. It is the same dress, so do not trust the length.</li>
          <li>The patchwork coat keeps its patches above the waist. Below it, seated, they are made up.</li>
          <li>The green trousers came out bluer seated.</li>
          <li>One hand came back darker with the yellow dress, standing.</li>
          <li>The service refused a second made-up adult without saying why. So this is one person and one chair.</li>
        </ul>
        <details>
          <summary>The full count, and where the measure itself is wrong</summary>
          <p>Color kept: {up.colour[0]} of {up.colour[1]} standing, {down.colour[0]} of {down.colour[1]} seated. Print kept: {up.print[0]} of {up.print[1]} standing, {down.print[0]} of {down.print[1]} seated. Four pieces are plain or too faint to judge. Everything else in the picture the same: {up.rest[0]} of {up.rest[1]} standing, {down.rest[0]} of {down.rest[1]} seated. All of it at once: {up.all[0]} of {up.all[1]} standing, {down.all[0]} of {down.all[1]} seated.</p>
          <p>The measure is strict and sometimes wrong. It took a fur cuff for a hand twice. It says the shirt and the vest lost their stripes, and you can see they did not. It missed the made-up patches. The pass lines were set on planted damage, and it called {scores.planted[0]} of {scores.planted[1]} planted cases right.</p>
          <p>Half the pictures took under {scores.median} seconds. The fastest took {scores.fastest}, the slowest {scores.slowest}.</p>
        </details>
      </div>
    </section>
  );
}
