import { useCallback, useEffect, useRef, useState } from 'react';
import {
  dateKeyLocal,
  minutesNowLocal,
  parseRoutineTimeToMinutes,
  routineAppliesTodayLocal,
} from '../adherence/timeUtils.js';
import {
  playAlarmSound,
  showMedicineNotification as notify,
  speakMedicineReminder as speak,
} from '../adherence/alarmUtils.js';

const SNOOZE_MS = 10 * 60 * 1000;
const POLL_MS = 5000;
/** If the tab wakes late, still ring within this many minutes after the scheduled minute. */
const RING_GRACE_AFTER_MINUTES = 25;
/** Avoid stacking audio if something double-triggers within a short window. */
const AUDIO_DEBOUNCE_MS = 2500;

/**
 * Polls local time against routine rows; fires modal + sound + notification + speech once per slot per day.
 * Uses refs for items / completion check so the timer is not reset on every React render (more reliable alarms).
 */
export function useRoutineAlarms({ items, isTaskDone, enabled }) {
  const [active, setActive] = useState(null);
  const activeRef = useRef(null);
  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  const itemsRef = useRef(items);
  const isTaskDoneRef = useRef(isTaskDone);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);
  useEffect(() => {
    isTaskDoneRef.current = isTaskDone;
  }, [isTaskDone]);

  const firedRef = useRef(new Set());
  const dayKeyRef = useRef(dateKeyLocal());
  const snoozeUntilRef = useRef({});
  const lastAudioAtRef = useRef(0);

  const bumpDay = useCallback(() => {
    const dk = dateKeyLocal();
    if (dk !== dayKeyRef.current) {
      dayKeyRef.current = dk;
      firedRef.current = new Set();
      snoozeUntilRef.current = {};
    }
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;

    const tick = () => {
      bumpDay();
      const dk = dayKeyRef.current;
      if (activeRef.current) return;

      const list = itemsRef.current;
      if (!list?.length) return;

      const nowMin = minutesNowLocal();
      const nowMs = Date.now();

      for (const row of list) {
        const { taskKey, taskTitle, scheduledTime } = row;
        if (!routineAppliesTodayLocal(row.weekdays)) continue;
        if (isTaskDoneRef.current(taskKey, dk)) continue;

        const slotMin = parseRoutineTimeToMinutes(scheduledTime);
        if (slotMin == null) continue;

        const snoozeEnd = snoozeUntilRef.current[taskKey];
        const pendingSnooze = snoozeEnd && nowMs < snoozeEnd;
        const snoozeDue = snoozeEnd && nowMs >= snoozeEnd;

        if (snoozeDue) {
          const rid = `${taskKey}|${dk}|sn-${snoozeEnd}`;
          if (firedRef.current.has(rid)) continue;
          firedRef.current.add(rid);
          delete snoozeUntilRef.current[taskKey];
          setActive(row);
          const t = Date.now();
          if (t - lastAudioAtRef.current > AUDIO_DEBOUNCE_MS) {
            lastAudioAtRef.current = t;
            playAlarmSound();
          }
          notify(`Routine: ${taskTitle}`, `Snoozed reminder — ${scheduledTime}`);
          speak(`Reminder: ${taskTitle}.`);
          return;
        }

        if (pendingSnooze) continue;

        const minutesAfterSlot = nowMin - slotMin;
        if (minutesAfterSlot < 0) continue;
        if (minutesAfterSlot > RING_GRACE_AFTER_MINUTES) continue;

        const rid = `${taskKey}|${dk}|m${slotMin}`;
        if (firedRef.current.has(rid)) continue;
        firedRef.current.add(rid);
        setActive(row);
        const t = Date.now();
        if (t - lastAudioAtRef.current > AUDIO_DEBOUNCE_MS) {
          lastAudioAtRef.current = t;
          playAlarmSound();
        }
        notify(`Routine: ${taskTitle}`, `Scheduled ${scheduledTime}`);
        speak(`Time for your routine: ${taskTitle}.`);
        return;
      }
    };

    const id = window.setInterval(tick, POLL_MS);
    const onVis = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', onVis);
    tick();
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', onVis);
    };
  }, [enabled, bumpDay]);

  const close = useCallback(() => {
    setActive(null);
  }, []);

  const snooze = useCallback(() => {
    if (!activeRef.current) return;
    const cur = activeRef.current;
    const dk = dayKeyRef.current;
    const slotMin = parseRoutineTimeToMinutes(cur.scheduledTime);
    if (slotMin != null) {
      firedRef.current.delete(`${cur.taskKey}|${dk}|m${slotMin}`);
    }
    const until = Date.now() + SNOOZE_MS;
    snoozeUntilRef.current[cur.taskKey] = until;
    setActive(null);
  }, []);

  return { active, close, snooze };
}
