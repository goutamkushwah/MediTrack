/** MediaPipe npm packages are IIFE scripts that attach constructors to `globalThis`. */

let runtimePromise;

export function loadMediaPipeRuntime() {
  if (!runtimePromise) {
    runtimePromise = Promise.all([
      import('@mediapipe/face_detection/face_detection.js'),
      import('@mediapipe/hands/hands.js'),
      import('@mediapipe/camera_utils/camera_utils.js'),
    ]).then(() => {
      const { FaceDetection, Hands, Camera } = globalThis;
      if (!FaceDetection || !Hands || !Camera) {
        throw new Error('MediaPipe vision libraries failed to initialize');
      }
      return { FaceDetection, Hands, Camera };
    });
  }
  return runtimePromise;
}
