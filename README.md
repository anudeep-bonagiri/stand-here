# Have a Seat

Shops show clothes on people standing up. This shows the same piece on someone sitting in a wheelchair, and what wheelchair users say to check before you buy. 3.6 million people in the US aged 15 and older used a wheelchair in 2010 ([US Census Bureau](https://www.census.gov/newsroom/facts-for-features/2015/cb15-ff10.html)).

Live: https://anudeepb.tech/hackathon/hackthefashion

![She sits down and the same shirt is shown on her in a wheelchair](docs/media/sit-down.gif)

Made for HackTheFashion Global'26, in the track Fashion for Everyone. It replaces an earlier idea in this repo, Stand Here. Everything here was made on December 23 and 24, 2026.

## What it does

- Pick one of eight pieces from the rail. Press Sit down. The same piece, on the same person, seated.
- Beside it, two things wheelchair users themselves say to check on that kind of piece, word for word, each linked to the page it came from.
- It says "This shows the look, not the fit" next to every piece. A generated picture cannot tell you if a waistband gapes.
- If the server has try-ons left, a last hanger called Yours takes a photo of your own garment and puts it on her. When they run out, the hanger is gone.

## How Clothsy is used

[Clothsy](https://clothsyai.fabricvton.com/docs/api) makes every picture on the page: 8 pieces, each standing and seated.

- `scripts/tryon.mjs` uploads both photos, starts the try-on with a title, checks every 2.5 seconds and copies the result at once, because the link dies after 24 hours. The idempotency key is a hash of the two files, so the same pair is never paid for twice.
- `server/route.mjs` is the live route. The key stays on the server. It asks Clothsy for the balance first and closes itself at zero.
- The pictures are kept byte for byte, so the AI label Clothsy writes into each file is still there. `npm run check:tryons` looks for it.
- Half of the 16 saved try-ons took under 25.4 seconds. The fastest took 15.8, the slowest 33.8.

## How often is it wrong?

`npm run score` measures all 16 pictures and spends nothing. The rows are in `data/scores.json`.

|  | Standing | Seated |
|---|---|---|
| Color kept | 6 of 8 | 4 of 8 |
| Average color difference (CIEDE2000, lightness counted half) | 3.7 | 4.7 |
| Print kept | 1 of 4 | 2 of 4 |
| Face, hands, chair and room the same | 6 of 8 | 7 of 8 |
| All of it | 3 of 8 | 3 of 8 |
| Median seconds | 21.5 | 22.0 |

What it got wrong:

- The yellow dress ends at the knee standing and near the ankle seated. Do not trust length.
- The patchwork coat has made-up patches below the waist when seated.
- The green trousers came out bluer seated.
- One hand came back darker, with the yellow dress, standing.
- Clothsy refused a second made-up adult, a man of about 57, six times in two poses with `IMAGE_REJECTED` and no reason. I did not retouch him or try again. So this is one person and one chair.
- A third made-up adult, a woman of about 62 in a folding steel chair, is drawn and marked (`public/people/cora-seated.jpg`). Clothsy took the upload. No try-on has run on her: three pieces standing and seated cost 6 credits and 3 are left. Until that runs, nothing here shows the idea holds on a second person.

How it measures:

- The garment is what changed inside the clothes, compared with its museum photo by average color and by its mix of colors.
- Everything outside the clothes is compared with the picture before, pixel by pixel, with 2 pixels of slack.
- The pass lines were set on planted damage before any result was measured. It calls 108 of 108 planted cases right: `npm run check:score`.
- I changed the measure twice after seeing results. At first it counted trousers the shirt had uncovered as part of the shirt, and it was too harsh on folds and shadows. The color line stayed at 5. The print line is set by a rule that changed with it.

Where the measure is wrong: it took a fur cuff for a hand twice, it says the shirt and the vest lost their stripes when you can see them, and it passed the made-up patches. `data/eye.json` has a second look at all 16, done by Claude Code. No person has marked them yet.

The first test, with its pass and fail numbers written down before it ran, is in `docs/KILL_TEST.md`.

## The person, the clothes and the words

- **Nobody in the pictures exists.** She was made with `gemini-3.1-flash-image`. Prompt, seed and model for every try, thrown-away ones too, are in `data/people.json`. She is labeled "made-up person" everywhere.
- **No wheelchair user has tested this.** The quotes are from people who wrote or spoke in public. `npm run check:quotes` opens the three pages and checks every word.
- **The clothes** are CC0 photos from the Smithsonian National Museum of African American History and Culture. Links are in `src/garments.js`. I painted over the maker's labels in the neck of the denim jacket and the suit jacket.
- **Your garment photo**, if you use Yours, is shrunk on your device, checked there for a face, and refused if it has one. Then it goes to Clothsy, which [keeps it and the result for 90 days and trains its AI on them](https://clothsyai.fabricvton.com/tos). The page says so before you choose a photo. This project does not store it.

## Run it

Needs Node 20 or later and Google Chrome for the checks.

```
npm install
npm run dev
npm test
npm run score
```

The page works without a key. For live try-ons put `CLOTHSY_API_KEY` in `.env.local`. `CREDITS_TO_KEEP=3` holds three try-ons back from visitors.
