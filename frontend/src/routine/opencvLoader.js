/**
 * Optional OpenCV.js (WASM) loader for lightweight motion hints during Routine alarms.
 * Loads from the official docs CDN; failures are non-fatal — detection falls back to MediaPipe only.
 */
export function loadOpenCvOnce() {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (window.cv?.Mat) return Promise.resolve(window.cv);
  if (window.__meditrackOpencvPromise) return window.__meditrackOpencvPromise;

  window.__meditrackOpencvPromise = new Promise((resolve) => {
    const done = () => resolve(window.cv?.Mat ? window.cv : null);
    const existing = document.querySelector('script[data-meditrack-opencv]');
    if (existing) {
      existing.addEventListener('load', done, { once: true });
      return;
    }
    const s = document.createElement('script');
    s.dataset.meditrackOpencv = '1';
    s.async = true;
    s.src = 'https://docs.opencv.org/4.8.0/opencv.js';
    s.onerror = () => done();
    s.onload = () => {
      const cv = window.cv;
      if (cv && typeof cv.onRuntimeInitialized === 'function') {
        cv.onRuntimeInitialized = () => done();
      } else {
        done();
      }
    };
    document.head.appendChild(s);
  });

  return window.__meditrackOpencvPromise;
}
