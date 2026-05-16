import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import RoutineMedicineVisionPanel from './RoutineMedicineVisionPanel.jsx';
import { useRoutineAlarmLoop } from '../hooks/useRoutineAlarmLoop.js';
import { ROUTINE_SUPPORT_DISCLAIMER } from './routineDisclaimer.js';
import { ROUTINE_ALARM_MAX_MS } from './routineAlarmConstants.js';

export default function RoutineAlarmFullscreen({
  active,
  dosage,
  silenceAlarmRef,
  onMedicineTaken,
  onSnooze,
  onDismiss,
  onAiMedicineTaken,
  onAlarmMissedDeadline,
  onNotifyBrowser,
}) {
  const [snapshotConsent, setSnapshotConsent] = useState(false);

  useRoutineAlarmLoop(active, { silenceRef: silenceAlarmRef });

  useEffect(() => {
    if (!active) {
      setSnapshotConsent(false);
      return undefined;
    }
    const id = window.setTimeout(() => {
      onAlarmMissedDeadline?.();
    }, ROUTINE_ALARM_MAX_MS);
    return () => window.clearTimeout(id);
  }, [active?.taskKey, active, onAlarmMissedDeadline]);

  return (
    <AnimatePresence>
      {active ? (
        <motion.div
          key="routine-alarm"
          className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="routine-alarm-title"
        >
          <motion.div
            className="max-h-[95vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-teal-400/40 bg-gradient-to-b from-slate-900 to-slate-950 p-6 text-white shadow-2xl"
            initial={{ scale: 0.92, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, y: 10 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          >
            <p className="text-center text-xs font-bold uppercase tracking-[0.2em] text-teal-300">
              Medicine reminder
            </p>
            <h2 id="routine-alarm-title" className="mt-2 text-center text-2xl font-bold leading-tight">
              {active.taskTitle}
            </h2>
            <p className="mt-1 text-center text-slate-300">Scheduled {active.scheduledTime}</p>
            {dosage ? (
              <p className="mt-3 rounded-2xl bg-white/5 px-4 py-3 text-center text-sm text-slate-100">
                <span className="font-semibold text-teal-200">Dosage:</span> {dosage}
              </p>
            ) : null}
            <p className="mt-3 text-center text-xs text-slate-400">
              Alarm chimes for up to 1 minute, until you confirm or AI sees a dose-to-mouth gesture.
            </p>

            <div className="mt-4 space-y-3">
              <p className="text-center text-[11px] leading-relaxed text-slate-400">
                Live camera preview below — active only while this alarm is open. No continuous recording;
                optional JPEG snapshot requires your consent.
              </p>
              <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-left text-[11px] text-slate-300">
                <input
                  type="checkbox"
                  className="mt-0.5"
                  checked={snapshotConsent}
                  onChange={(e) => setSnapshotConsent(e.target.checked)}
                />
                <span>Allow a one-time local snapshot (never uploaded) after AI detects taking medicine.</span>
              </label>
              <RoutineMedicineVisionPanel
                enabled={Boolean(active)}
                silenceRef={silenceAlarmRef}
                snapshotConsent={snapshotConsent}
                onMedicineTakenDetected={onAiMedicineTaken}
              />
            </div>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:justify-center">
              <button
                type="button"
                className="min-h-[48px] flex-1 rounded-2xl bg-gradient-to-r from-teal-500 to-emerald-500 px-4 py-3 text-center text-sm font-bold text-white shadow-lg transition hover:brightness-110"
                onClick={() => {
                  onNotifyBrowser?.();
                  onMedicineTaken?.();
                }}
              >
                Medicine taken
              </button>
              <button
                type="button"
                className="min-h-[48px] flex-1 rounded-2xl bg-amber-400 px-4 py-3 text-center text-sm font-bold text-slate-900 shadow-lg transition hover:brightness-110"
                onClick={onSnooze}
              >
                Snooze 10 min
              </button>
              <button
                type="button"
                className="min-h-[48px] flex-1 rounded-2xl border border-slate-500 bg-slate-800/80 px-4 py-3 text-center text-sm font-semibold text-slate-100 hover:bg-slate-700"
                onClick={onDismiss}
              >
                Dismiss
              </button>
            </div>

            <p className="mt-5 border-t border-white/10 pt-4 text-center text-[11px] leading-snug text-slate-500">
              {ROUTINE_SUPPORT_DISCLAIMER}
            </p>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
