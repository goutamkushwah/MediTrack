/**
 * Heuristic scoring for “hand brings dose toward visible face” using MediaPipe
 * normalized landmarks (0–1). Support tool only — not medical-grade validation.
 */

/** @param {import('@mediapipe/face_detection').NormalizedRect} bb */
export function mouthAnchorFromFaceBox(bb) {
  return { x: bb.xCenter, y: bb.yCenter + bb.height * 0.26 };
}

function faceDetectionStrength(det) {
  if (!det) return 0;
  const s = det.score;
  if (Array.isArray(s) && s.length) return Number(s[0]);
  if (typeof s === 'number') return s;
  return 0.72;
}

/**
 * @param {import('@mediapipe/face_detection').Detection | undefined} det
 * @param {import('@mediapipe/hands').NormalizedLandmarkList[] | undefined} multiHandLandmarks
 * @param {{ prevWristY: number | null }} gesture
 * @param {number} motionHint 0–1 from optional OpenCV frame delta
 */
export function scoreMedicineGesture(det, multiHandLandmarks, gesture, motionHint = 0) {
  if (!det?.boundingBox) {
    return { raw01: 0, faceVisible: false, handVisible: false, mouth: null, handTip: null, gestureBoost: 0 };
  }
  const bb = det.boundingBox;
  const mouth = mouthAnchorFromFaceBox(bb);
  const faceScore = faceDetectionStrength(det);
  const faceBottom = bb.yCenter + bb.height * 0.55;

  let handTip = null;
  let wrist = null;
  let handNear = 0;
  if (multiHandLandmarks?.length) {
    const lm = multiHandLandmarks[0];
    wrist = lm[0];
    handTip = lm[8];
    const d = Math.hypot(handTip.x - mouth.x, handTip.y - mouth.y);
    handNear = Math.max(0, Math.min(1, 1 - d / 0.2));
  }

  let gestureBoost = 0;
  if (wrist && gesture.prevWristY != null) {
    const movedUp = wrist.y < gesture.prevWristY - 0.012;
    const wasBelowFace = gesture.prevWristY > faceBottom;
    const nowNearMouth = handTip && Math.hypot(handTip.x - mouth.x, handTip.y - mouth.y) < 0.14;
    if (movedUp && wasBelowFace && nowNearMouth) gestureBoost = 0.12;
  }
  if (wrist) gesture.prevWristY = wrist.y;

  const drinkingHint =
    handTip && handTip.y > mouth.y && handTip.y < mouth.y + 0.12 && Math.abs(handTip.x - mouth.x) < 0.08 ? 0.06 : 0;

  const raw01 = Math.min(
    1,
    faceScore * 0.38 + handNear * 0.44 + gestureBoost + drinkingHint + motionHint * 0.12,
  );

  return {
    raw01,
    faceVisible: faceScore >= 0.5,
    handVisible: Boolean(multiHandLandmarks?.length),
    mouth,
    handTip,
    gestureBoost,
    faceBox: bb,
  };
}
