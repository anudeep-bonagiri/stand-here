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
