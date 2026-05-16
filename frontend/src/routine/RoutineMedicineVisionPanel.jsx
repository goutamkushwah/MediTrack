import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { loadMediaPipeRuntime } from './mediapipeLoader.js';
import { scoreMedicineGesture } from './medicineDetectionScoring.js';
import { loadOpenCvOnce } from './opencvLoader.js';
import {
  ROUTINE_AI_CONFIDENCE_THRESHOLD,
  ROUTINE_DETECTION_INTERVAL_MS,
} from './routineAlarmConstants.js';

let tfModulePromise;

async function getTf() {
  if (!tfModulePromise) {
    tfModulePromise = import('@tensorflow/tfjs').then(async (tf) => {
      await tf.ready();
      return tf;
    });
  }
  return tfModulePromise;
}

/** EMA via TensorFlow.js scalar ops (runs inside tf.tidy). */
function tfSmooth(prev01, raw01, tf) {
  return tf.tidy(() => {
    const prev = tf.scalar(prev01);
    const raw = tf.scalar(raw01);
    return tf.add(tf.mul(prev, 0.88), tf.mul(raw, 0.12)).dataSync()[0];
  });
}

/**
 * OpenCV.js (optional motion) + MediaPipe Face/Hands + TensorFlow.js smoothing — Routine alarm only.
 * Camera runs only while `enabled`. No cloud video; optional JPEG snapshot only with consent.
 */
export default function RoutineMedicineVisionPanel({
  enabled,
  silenceRef,
  onMedicineTakenDetected,
  snapshotConsent = false,
}) {
  const videoRef = useRef(null);
  const overlayRef = useRef(null);
  const cameraRef = useRef(null);
  const latestFaceRef = useRef(null);
  const latestHandsRef = useRef(null);
  const gestureRef = useRef({ prevWristY: null });
  const motionRef = useRef(0);
  const intervalRef = useRef(null);
  const emaJsRef = useRef(0);
  const doneRef = useRef(false);
  const debugRef = useRef(false);
  const [status, setStatus] = useState('idle');
  const [faceOn, setFaceOn] = useState(false);
  const [handOn, setHandOn] = useState(false);
  const [confidencePct, setConfidencePct] = useState(0);
  const [debugUi, setDebugUi] = useState(false);
  const [success, setSuccess] = useState(false);
  const highHitsRef = useRef(0);

  useEffect(() => {
    debugRef.current = debugUi;
  }, [debugUi]);

  const cleanupMedia = useCallback(() => {
    if (intervalRef.current) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (cameraRef.current) {
      try {
        cameraRef.current.stop();
      } catch {
        /* ignore */
      }
      cameraRef.current = null;
    }
    latestFaceRef.current = null;
    latestHandsRef.current = null;
    gestureRef.current = { prevWristY: null };
    motionRef.current = 0;
    highHitsRef.current = 0;
    emaJsRef.current = 0;
  }, []);

  const finalize = useCallback(
    (confidence) => {
      if (doneRef.current) return;
      doneRef.current = true;
      if (silenceRef) silenceRef.current = true;
      setSuccess(true);
      setStatus('Medicine taken detected');
      try {
        if (snapshotConsent && videoRef.current) {
          const c = document.createElement('canvas');
          c.width = videoRef.current.videoWidth || 640;
          c.height = videoRef.current.videoHeight || 480;
          const ctx = c.getContext('2d');
          if (ctx) {
            ctx.drawImage(videoRef.current, 0, 0, c.width, c.height);
            void c.toDataURL('image/jpeg', 0.82);
          }
        }
      } catch {
        /* optional local snapshot only */
      }
      window.setTimeout(() => {
        onMedicineTakenDetected?.({ confidence });
      }, 700);
    },
    [onMedicineTakenDetected, silenceRef, snapshotConsent],
  );

  useEffect(() => {
    if (!enabled) {
      doneRef.current = false;
      setSuccess(false);
      setStatus('idle');
      setFaceOn(false);
      setHandOn(false);
      setConfidencePct(0);
      cleanupMedia();
      return undefined;
    }

    doneRef.current = false;
    setSuccess(false);
    gestureRef.current = { prevWristY: null };
    highHitsRef.current = 0;
    emaJsRef.current = 0;
    setStatus('Starting camera…');

    let cancelled = false;

    void (async () => {
      const tfCached = await getTf().catch(() => null);
      void loadOpenCvOnce().catch(() => {});

      try {
        const { FaceDetection, Hands, Camera } = await loadMediaPipeRuntime();
        const faceDetection = new FaceDetection({
          locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_detection/${file}`,
        });
        faceDetection.setOptions({ model: 'short', minDetectionConfidence: 0.55 });
        faceDetection.onResults((results) => {
          if (cancelled || doneRef.current) return;
          latestFaceRef.current = results;
        });

        const hands = new Hands({
          locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
        });
        hands.setOptions({
          maxNumHands: 1,
          modelComplexity: 0,
          minDetectionConfidence: 0.65,
          minTrackingConfidence: 0.55,
        });
        hands.onResults((results) => {
          if (cancelled || doneRef.current) return;
          latestHandsRef.current = results;
        });

        if (!videoRef.current || cancelled) return;
        const cam = new Camera(videoRef.current, {
          onFrame: async () => {
            if (cancelled || doneRef.current || !videoRef.current) return;
            await faceDetection.send({ image: videoRef.current });
            await hands.send({ image: videoRef.current });
          },
          width: 480,
          height: 360,
        });
        cameraRef.current = cam;
        await cam.start();
        if (cancelled) return;
        setStatus('Live — bring dose toward your face');

        intervalRef.current = window.setInterval(() => {
          if (cancelled || doneRef.current) return;
          const faceRes = latestFaceRef.current;
          const handsRes = latestHandsRef.current;
          const det = faceRes?.detections?.[0];
          const multiLm = handsRes?.multiHandLandmarks;

          const scored = scoreMedicineGesture(det, multiLm, gestureRef.current, motionRef.current);
          setFaceOn(scored.faceVisible);
          setHandOn(scored.handVisible);

          let smoothed01 = emaJsRef.current * 0.88 + scored.raw01 * 0.12;
          if (tfCached) {
            try {
              smoothed01 = tfSmooth(emaJsRef.current, scored.raw01, tfCached);
            } catch {
              smoothed01 = emaJsRef.current * 0.88 + scored.raw01 * 0.12;
            }
          }
          emaJsRef.current = smoothed01;
          const pct = Math.min(100, Math.max(0, Math.round(smoothed01 * 1000) / 10));
          setConfidencePct(pct);

          if (debugRef.current && overlayRef.current && videoRef.current) {
            drawDebugOverlay(overlayRef.current, videoRef.current, scored);
          }

          if (scored.faceVisible && scored.handVisible && pct >= ROUTINE_AI_CONFIDENCE_THRESHOLD) {
            highHitsRef.current += 1;
          } else {
            highHitsRef.current = Math.max(0, highHitsRef.current - 1);
          }

          if (highHitsRef.current >= 2) {
            finalize(pct);
          }
        }, ROUTINE_DETECTION_INTERVAL_MS);
      } catch (e) {
        if (!cancelled) setStatus(e instanceof Error ? e.message : 'Camera / vision unavailable');
      }
    })();

    return () => {
      cancelled = true;
      cleanupMedia();
    };
  }, [enabled, cleanupMedia, finalize]);

  return (
    <div className="rounded-2xl border border-teal-500/30 bg-slate-950/90 p-3 text-slate-100 shadow-inner">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-teal-300">AI medicine detection</p>
        <label className="flex cursor-pointer items-center gap-1.5 text-[10px] text-slate-400">
          <input type="checkbox" checked={debugUi} onChange={(e) => setDebugUi(e.target.checked)} />
          Debug overlay
        </label>
      </div>

      <div className="relative mx-auto aspect-video w-full max-w-md overflow-hidden rounded-xl bg-black">
        <video ref={videoRef} className="h-full w-full object-cover" playsInline muted />
        {debugUi ? (
          <canvas
            ref={overlayRef}
            className="pointer-events-none absolute inset-0 h-full w-full"
            width={480}
            height={360}
          />
        ) : null}
        <div className="pointer-events-none absolute left-2 top-2 flex flex-col gap-1 text-[10px] font-bold">
          <span
            className={`rounded px-1.5 py-0.5 ${faceOn ? 'bg-emerald-600/90 text-white' : 'bg-slate-800/90 text-slate-300'}`}
          >
            Face {faceOn ? 'ON' : '…'}
          </span>
          <span
            className={`rounded px-1.5 py-0.5 ${handOn ? 'bg-emerald-600/90 text-white' : 'bg-slate-800/90 text-slate-300'}`}
          >
            Hand {handOn ? 'ON' : '…'}
          </span>
        </div>
        <div className="pointer-events-none absolute bottom-2 right-2 rounded-lg bg-black/70 px-2 py-1 text-xs font-mono text-teal-200">
          {confidencePct.toFixed(0)}% / {ROUTINE_AI_CONFIDENCE_THRESHOLD}%
        </div>

        <AnimatePresence>
          {success ? (
            <motion.div
              className="pointer-events-none absolute inset-0 flex items-center justify-center bg-emerald-600/25 backdrop-blur-sm"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <motion.p
                className="rounded-2xl bg-emerald-500 px-6 py-4 text-center text-lg font-black text-white shadow-xl"
                initial={{ scale: 0.6, y: 20 }}
                animate={{ scale: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 400, damping: 22 }}
              >
                Medicine taken detected
              </motion.p>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      <p className="mt-2 text-center text-xs text-slate-300">{status}</p>
      <p className="mt-1 text-center text-[10px] text-slate-500">
        Camera only during this alarm. No cloud video. MediaPipe + optional OpenCV motion + TF.js EMA.
      </p>
    </div>
  );
}

function drawDebugOverlay(canvas, video, scored) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(video, 0, 0, w, h);
  const bb = scored.faceBox;
  if (bb) {
    const x = (bb.xCenter - bb.width / 2) * w;
    const y = (bb.yCenter - bb.height / 2) * h;
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.9)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, bb.width * w, bb.height * h);
  }
  if (scored.mouth) {
    ctx.fillStyle = 'rgba(251, 191, 36, 0.95)';
    ctx.beginPath();
    ctx.arc(scored.mouth.x * w, scored.mouth.y * h, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  if (scored.handTip) {
    ctx.fillStyle = 'rgba(244, 63, 94, 0.95)';
    ctx.beginPath();
    ctx.arc(scored.handTip.x * w, scored.handTip.y * h, 8, 0, Math.PI * 2);
    ctx.fill();
  }
}
