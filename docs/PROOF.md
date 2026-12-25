# Proof it runs live

Newest last. Each entry is a real run of the sponsor's tech in this project.
- `hack prove -- <command>` runs the command with .env.local loaded and records what it printed.
- `hack prove --saw "what you saw"` records a run only a person can do: a camera on your face, a phone, a device.

## 2026-12-23 21:32 PASS command: `node spike/pose.mjs`
Commit: dc25d97
Exit 0 in 4 s
```
PoseLandmarker lite, numPoses 2, VIDEO mode, CPU, headless Chrome on this Mac. Still photos, no camera.
model and wasm loaded in 1067 ms
one person (MediaPipe test photo) (1000x667)
  poses found: 1   median 21.4 ms per frame (47 frames per second)   brightness 177
  visibility: {"leftWrist":0.99,"rightWrist":0.98,"leftHip":1,"rightHip":1,"leftAnkle":0.99,"rightAnkle":0.99}
  gate for a top: green
  gate for a long piece: green
same photo twice, side by side (2000x667)
  poses found: 2   median 25.7 ms per frame (39 frames per second)   brightness 177
  visibility: {"leftWrist":0.99,"rightWrist":0.99,"leftHip":1,"rightHip":1,"leftAnkle":0.99,"rightAnkle":0.99}
  gate for a top: red: Only one person in the frame
  gate for a long piece: red: Only one person in the frame
no person (photo of food) (480x325)
  poses found: 0   median 9.3 ms per frame (108 frames per second)   brightness 128
  gate for a top: red: Step into the frame
  gate for a long piece: red: Step into the frame
Result: PASS. Expected 1, 2 and 0 poses, got 1, 2 and 0.
Not measured here: speed on a phone browser, a live camera, covered wrists and hips.
```

## 2026-12-23 21:32 PASS command: `node spike/reach.mjs`
Commit: dc25d97
Exit 0 in 0 s
```
Clothsy reach check against https://api.clothsyai.fabricvton.com/api/v1. No key used. No try-on is run.
ok   GET /account with a made-up key: HTTP 401 INVALID_API_KEY in 190 ms (docs say 401 INVALID_API_KEY)
ok   POST /tryons with a made-up key: HTTP 401 INVALID_API_KEY in 50 ms (docs say 401 INVALID_API_KEY)
Result: the API is live and rejects a bad key the way its docs say. Try-on itself is still unproven.
```

## 2026-12-24 19:46 PASS command: `node checks/kill-test.mjs`
Commit: f8e8861
Exit 0 in 4 s
```
striped-shirt: chair 0.0%, hands 0.0%, face 0.0%, rest 0.0%, 1194x1600, whole
green-trousers: chair 0.0%, hands 1.2%, face 0.0%, rest 0.0%, 1194x1600, whole
velvet-coat: chair 6.0%, hands 20.2%, face 0.0%, rest 1.0%, 1194x1600, MELTED (hands)
1 of 3 melted, the line is 2
```

## 2026-12-24 20:17 PASS command: `node scripts/score.mjs`
Commit: 1490d90
Exit 0 in 19 s
```
striped-shirt   standing  colour     5 LOST  print  50.8 (54.5) LOST  rest 0% face 0% hands 0% chair -% same  16.1 s
striped-shirt   seated    colour   5.3 LOST  print    53 (54.5) LOST  rest 0% face 0% hands 0% chair 0% same  33.8 s
velvet-coat     standing  colour   2.5 kept  print    51 (58.5) LOST  rest 1% face 0.7% hands 31.4% chair -% CHANGED  16.4 s
velvet-coat     seated    colour   1.1 kept  print  67.5 (58.5) kept  rest 1% face 0% hands 19.8% chair 6% CHANGED  16.7 s
denim-jacket    standing  colour     4 kept  print    -       rest 0% face 0% hands 0% chair -% same  27.4 s
denim-jacket    seated    colour     4 kept  print    -       rest 0% face 0% hands 0% chair 0% same  15.8 s
yellow-dress    standing  colour   3.9 kept  print    -       rest 0.2% face 0% hands 17.7% chair -% CHANGED  16.1 s
yellow-dress    seated    colour   4.6 kept  print    -       rest 0.1% face 0% hands 4.7% chair 0% same  16.1 s
striped-vest    standing  colour   3.1 kept  print  43.9 (62.5) LOST  rest 0.2% face 0% hands 2.4% chair -% same  26.7 s
striped-vest    seated    colour   5.8 LOST  print  33.6 (62.5) LOST  rest 0% face 0% hands 0% chair 0% same  29.8 s
green-trousers  standing  colour   2.6 kept  print    -       rest 0% face 0% hands 0.9% chair -% same  16 s
green-trousers  seated    colour   6.9 LOST  print    -       rest 0% face 0% hands 1.2% chair 0% same  25.4 s
patchwork-coat  standing  colour   5.1 LOST  print  61.5 (44.7) kept  rest 0% face 0% hands 3.2% chair -% same  32.3 s
patchwork-coat  seated    colour   5.9 LOST  print    64 (44.7) kept  rest 0.4% face 0% hands 0.1% chair 1% same  29.2 s
suit-jacket     standing  colour   3.2 kept  print    -       rest 0% face 0% hands 3.5% chair -% same  32 s
suit-jacket     seated    colour   3.9 kept  print    -       rest 0% face 0% hands 0% chair 0.3% same  18.7 s
{"standing":{"colour":[6,8],"print":[1,4],"rest":[6,8],"all":[3,8],"medianSeconds":21.5},"seated":{"colour":[4,8],"print":[2,4],"rest":[7,8],"all":[3,8],"medianSeconds":22}}
```

## 2026-12-24 One live try-on through the page
Run by a script in a headless browser on this Mac, against `vite preview` with the real key on the server side.
- Opened the page, pressed Yours, ticked the box, chose a CC0 photo of a floral peach jacket (https://nmaahc.si.edu/object/nmaahc_2007.3.658).
- The page checked the photo for a face, sent it through `server/route.mjs`, and showed the result after 19.2 s. 1 credit. The picture is docs/media/live-try.jpg.
- Before that, with the send blocked: a text file named .jpg, an empty file, a 90 pixel picture and two photos of the made-up woman were all refused on the device, and nothing was sent.
