import { useEffect, useRef } from 'react';
import { playAlarmSound } from '../adherence/alarmUtils.js';
import { ROUTINE_ALARM_MAX_MS } from '../routine/routineAlarmConstants.js';

const CHIME_EVERY_MS = 3500;

/**
 * While `active` is truthy, repeat alarm chimes for up to one minute (Routine-only UX).
 * When `silenceRef?.current` is true, chimes pause (e.g. after AI detects medicine taken).
 */
export function useRoutineAlarmLoop(active, options = {}) {
  const { silenceRef } = options;
  const key = active ? `${active.taskKey}|${active.scheduledTime}` : '';
  const startRef = useRef(0);

  useEffect(() => {
    if (!active) return undefined;
    startRef.current = Date.now();
    const tick = () => {
      if (silenceRef?.current) return;
      if (Date.now() - startRef.current > ROUTINE_ALARM_MAX_MS) return;
      playAlarmSound();
    };
    tick();
    const id = window.setInterval(tick, CHIME_EVERY_MS);
    return () => window.clearInterval(id);
  }, [key, active, silenceRef]);
}
