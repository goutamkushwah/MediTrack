let sharedAudioCtx = null;
let audioPrimingInstalls = 0;

function getSharedAudioContext() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new Ctx();
  }
  return sharedAudioCtx;
}

function onAlarmAudioPrimingGesture() {
  const ctx = getSharedAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
}

/**
 * Browsers block AudioContext / HTMLAudio until a user gesture. Call from Routine (or app)
 * so the first tap anywhere on the window resumes audio for later alarms.
 */
export function installRoutineAlarmAudioPriming() {
  if (typeof window === 'undefined') return () => {};
  if (audioPrimingInstalls === 0) {
    for (const type of ['pointerdown', 'touchstart', 'keydown']) {
      window.addEventListener(type, onAlarmAudioPrimingGesture, true);
    }
  }
  audioPrimingInstalls += 1;
  return () => {
    audioPrimingInstalls -= 1;
    if (audioPrimingInstalls <= 0) {
      audioPrimingInstalls = 0;
      for (const type of ['pointerdown', 'touchstart', 'keydown']) {
        window.removeEventListener(type, onAlarmAudioPrimingGesture, true);
      }
    }
  };
}

export function pulseRoutineAlarmHaptic() {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([160, 100, 160]);
    }
  } catch {
    /* ignore */
  }
}

async function playOscillatorBeep() {
  const ctx = getSharedAudioContext();
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
  } catch {
    /* still try — some browsers allow after gesture */
  }
  try {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = 880;
    o.connect(g);
    g.connect(ctx.destination);
    const now = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.22, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
    o.start(now);
    o.stop(now + 0.52);
  } catch {
    /* ignore */
  }
}

/** WebAudio tone (shared context + resume). Optional `/alarm.mp3` is not shipped — rely on this path. */
export function playAlarmSound() {
  pulseRoutineAlarmHaptic();
  void playOscillatorBeep();
}

/** Browser Notification when permitted. */
export function showMedicineNotification(title, body) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    // eslint-disable-next-line no-new
    new Notification(title, { body, tag: 'meditrack-routine', requireInteraction: false });
  } catch {
    /* ignore */
  }
}

/** Speech synthesis reminder. */
export function speakMedicineReminder(text) {
  if (!window.speechSynthesis) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 0.95;
    u.pitch = 1;
    window.speechSynthesis.speak(u);
  } catch {
    /* ignore */
  }
}

export function requestNotificationPermission() {
  if (!('Notification' in window)) return Promise.resolve('unsupported');
  return Notification.requestPermission();
}

/** Stop any in-progress voice reminder (e.g. when the user dismisses the popup). */
export function cancelSpeech() {
  try {
    window.speechSynthesis?.cancel();
  } catch {
    /* ignore */
  }
}
