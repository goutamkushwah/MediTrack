import { getRoutineFirebaseConfig } from './routineFirebaseConfig.js';
import { showMedicineNotification } from '../adherence/alarmUtils.js';

const ROUTINE_FB_APP_NAME = 'meditrack-routine-fcm';

let teardownOnMessage = null;

function readPayload(payload) {
  const n = payload?.notification;
  const d = payload?.data || {};
  const title = n?.title || d.title || 'mediTrack';
  const body = n?.body || d.body || 'Routine reminder';
  return { title, body };
}

/**
 * Firebase Cloud Messaging for the Routine module only (medicine reminders,
 * missed-dose / caretaker-style pushes when sent from your backend with the right data payload).
 */
export function isRoutineFcmConfigured() {
  return getRoutineFirebaseConfig() != null && Boolean(import.meta.env.VITE_FIREBASE_VAPID_KEY?.trim());
}

export async function initRoutineFcm() {
  if (!isRoutineFcmConfigured()) {
    return { ok: false, reason: 'not_configured' };
  }
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return { ok: false, reason: 'unsupported' };
  }
  if (!('Notification' in window) || Notification.permission !== 'granted') {
    return { ok: false, reason: 'permission' };
  }

  const { isSupported } = await import('firebase/messaging');
  if (!(await isSupported())) {
    return { ok: false, reason: 'unsupported' };
  }

  const config = getRoutineFirebaseConfig();
  const { initializeApp, getApp } = await import('firebase/app');
  const { getMessaging, getToken, onMessage } = await import('firebase/messaging');

  let app;
  try {
    app = getApp(ROUTINE_FB_APP_NAME);
  } catch {
    app = initializeApp(config, ROUTINE_FB_APP_NAME);
  }

  const messaging = getMessaging(app);
  const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY?.trim();
  if (!vapidKey) {
    return { ok: false, reason: 'not_configured' };
  }

  const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js', {
    scope: '/',
  });

  let token;
  try {
    token = await getToken(messaging, { vapidKey, serviceWorkerRegistration: registration });
  } catch {
    return { ok: false, reason: 'token_failed' };
  }

  if (teardownOnMessage) {
    teardownOnMessage();
    teardownOnMessage = null;
  }
  teardownOnMessage = onMessage(messaging, (payload) => {
    const { title, body } = readPayload(payload);
    showMedicineNotification(title, body);
  });

  return { ok: true, token };
}

export function disposeRoutineFcmListeners() {
  if (teardownOnMessage) {
    teardownOnMessage();
    teardownOnMessage = null;
  }
}
