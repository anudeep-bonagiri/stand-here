// Makes the pictures of people. Nobody in them exists.
//   node --env-file=.env.local scripts/people.mjs <id>
// Every try is written to data/people.json with its prompt, seed, model and price, thrown-away ones too.
// A picture that is already on disk is never made again.
import { execFileSync } from 'node:child_process';
import { readFile, writeFile, access, mkdir } from 'node:fs/promises';

const MODEL = 'gemini-3.1-flash-image';
const PRICE = 0.101; // US dollars for one 2K picture, from https://aistudio.google.com/docs/pricing on 2026-12-24
const ROOM = 'A plain, empty photo studio: one smooth wall and floor in the same matte warm light grey, soft even daylight from the left, a faint natural shadow under the subject. Nothing else in the room. No text, no logo, no pattern.';
const RULES = 'A sharp, natural, unretouched looking studio photograph with true skin texture. The person is invented and must not resemble any known person. Fully and plainly clothed, modest and dignified. Both hands are clearly visible with five natural fingers each. The whole body from the top of the head to the shoes is inside the frame with a little space around it.';

export const PEOPLE = {
  'ada-standing': {
    seed: 4101,
    prompt: `Full length photograph of an invented woman aged about 48, medium brown skin, short natural hair going grey, small calm smile, average build. She stands facing the camera, weight on both feet, arms relaxed and slightly away from her sides. She wears a plain fitted light grey crew neck T-shirt with short sleeves, plain straight navy trousers to the ankle and plain white flat shoes. ${ROOM} ${RULES}`,
  },
  'ada-seated': {
    seed: 4102, from: 'ada-standing',
    prompt: `The same woman, same face, same hair, same clothes, same shoes, same room and light. Now she sits upright and at ease in her own modern manual wheelchair: slim matte black rigid frame, two large rear wheels with thin spokes and push rims, two small front wheels, a low backrest, one footplate with both shoes resting on it. The chair is turned slightly to the side, about 25 degrees, so both large wheels can be seen, and she looks at the camera. Her hands rest on her thighs, apart from each other. The camera is level with her chest. The whole chair and the whole person are inside the frame. ${ROOM} ${RULES}`,
  },
  'cora-standing': {
    seed: 6301,
    prompt: `Full length photograph of an invented woman aged about 62, fair skin with freckles and laugh lines, straight silver hair cut to the jaw, round glasses with thin frames, open friendly look, tall and slim build. She stands facing the camera, weight on both feet, arms relaxed and slightly away from her sides. She wears a plain fitted white crew neck T-shirt with short sleeves, plain straight mid grey trousers to the ankle and plain dark brown flat shoes. ${ROOM} ${RULES}`,
  },
  'cora-seated': {
    seed: 6302, from: 'cora-standing',
    prompt: `The same woman, same face, same hair, same glasses, same clothes, same shoes, same room and light. Now she sits upright and at ease in her own folding manual wheelchair: polished silver steel tube frame with a cross brace under the seat, two push handles behind a tall black fabric backrest, two large rear wheels with grey tyres, thin spokes and silver push rims, two small front wheels, and two separate swing away footplates with one shoe on each. No armrests. The chair is turned slightly to the other side, about 25 degrees toward the right of the picture, so both large wheels can be seen, and she looks at the camera. Her hands rest on her thighs, apart from each other. The camera is level with her chest. The whole chair and the whole person are inside the frame. ${ROOM} ${RULES}`,
  },
};

const LOG = 'data/people.json';
const have = (f) => access(f).then(() => true, () => false);

async function make(id) {
  const p = PEOPLE[id];
  if (!p) throw new Error(`No such person: ${id}. Known: ${Object.keys(PEOPLE).join(', ')}`);
  const file = `public/people/${id}.jpg`;
  if (await have(file)) return console.log(`${file} is already saved, nothing spent`);
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not set');
  const parts = [{ text: p.prompt }];
  if (p.from) parts.unshift({ inlineData: { mimeType: 'image/jpeg', data: (await readFile(`public/people/${p.from}.jpg`)).toString('base64') } });
  const t0 = Date.now();
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseModalities: ['IMAGE'], seed: p.seed, imageConfig: { aspectRatio: '3:4', imageSize: '2K' } } }),
  });
  const j = await res.json();
  if (!res.ok) throw new Error(`${res.status} ${j.error?.message}`);
  const img = j.candidates?.[0]?.content?.parts?.find((x) => x.inlineData)?.inlineData;
  if (!img) throw new Error(`No picture came back: ${j.candidates?.[0]?.finishReason ?? JSON.stringify(j.promptFeedback)}`);
  await mkdir('public/people', { recursive: true });
  const raw = `public/people/${id}.jpg`;
  await writeFile(raw, Buffer.from(img.data, 'base64'));
  execFileSync('sips', ['-Z', '1600', '-s', 'format', 'jpeg', '-s', 'formatOptions', '90', raw, '--out', raw]); // 1600 px high, the size Clothsy advises
  const log = await readFile(LOG, 'utf8').then(JSON.parse, () => []);
  log.push({ id, file: raw, model: MODEL, seed: p.seed, from: p.from ?? null, prompt: p.prompt, seconds: (Date.now() - t0) / 1000, usd: PRICE, at: new Date().toISOString(), kept: null, why: null });
  await writeFile(LOG, JSON.stringify(log, null, 1));
  console.log(`${raw} ${img.mimeType} in ${(Date.now() - t0) / 1000} s, about $${PRICE}`);
}

if (process.argv[2]) await make(process.argv[2]);
