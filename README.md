# Stand Here

For online shoppers: a camera that takes your try-on photo only when it will work, then shows it faster.

Stand Here is the photo step in front of a Clothsy try-on. Clothsy is the AI try-on service that makes the picture. Track: Try-On Commerce.

## What runs today

- The gate. Plain code in `src/gate/checks.js` reads pose points and camera pixels and decides: exactly one person, the body area this garment covers is in frame, arms clear of the torso, light even. It returns one instruction at a time, such as "Uncross your arms".
- The auto shutter. It fires once the gate has stayed green for 0.9 seconds.
- One screen. Pick a piece, tick consent, start the camera. The outline is dashed black with the instruction, turns solid green, and the photo is taken by itself and shrunk to 1600 px on the device. Before the camera starts, a line figure acts out the first instruction and the same gate code reads the drawing.
- A server route, `/api/tryon`, that uploads the photo to Clothsy, starts the try-on and polls it. The key stays on the server.

## What does not run yet

- No try-on has been made. There is no Clothsy key on the server yet, so the screen says "not connected" and sends nothing.
- The shop has three pieces. The photos are CC0, from the Smithsonian National Museum of African American History and Culture. Links are in `src/garments.js`.
- The camera screen has not been run on a phone yet.
- The gate limits are starting values. They have not been tested against Clothsy results.
- The proof sheet on the page is empty. Its ten pairs are in `src/proof.js` and every frame says "not shot yet" until a real run fills it.
- No copy of results to storage, no background try-ons.

## Run it

Needs Node 20 or later.

```
npm install
npm test
npm run dev
```

`npm run dev` prints a local address. Open it in a browser on the same computer and allow the camera.

To connect Clothsy, put `CLOTHSY_API_KEY` in `.env.local` and add garment photos to `public/garments/`, then set each `file` in `src/garments.js`.

## Checks you can run

- `npm test` runs the tests for the gate and the server route.
- `npm run spike:pose` loads the real pose model in headless Chrome and runs the gate on public test photos. No camera.
- `npm run spike:reach` checks that the Clothsy API is live. No key, no try-on.
- `npm run spike -- good.jpg bad.jpg garment.jpg "Title"` runs two real try-ons and times them. Needs the key and uses up to 2 credits.

Recorded runs are in `docs/PROOF.md`.

## Photos of people

Only photos of adults who agreed. The screen will not start the camera until the consent box is ticked, and the server refuses a request without it.
