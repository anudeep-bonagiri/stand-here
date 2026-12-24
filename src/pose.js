// Loads MediaPipe PoseLandmarker in the browser. Web has no LIVE_STREAM mode,
// so this uses VIDEO mode and the caller drives it from requestAnimationFrame.
// numPoses is 2 so a second person in the frame is seen and refused.
import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';

const WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

export async function loadPose() {
  const files = await FilesetResolver.forVisionTasks(WASM);
  const make = (delegate) => PoseLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: MODEL, delegate },
    runningMode: 'VIDEO',
    numPoses: 2,
  });
  try { return await make('GPU'); } catch { return await make('CPU'); }
}
