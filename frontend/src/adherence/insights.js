/**
 * Rule-based "AI" insights — frontend only, derived from logs + schedules.
 */

import { routineData } from '../data/routineData.js';
import {
  dateKeyLocal,
  minutesNowLocal,
  parseScheduleToMinutes,
} from './timeUtils.js';
import { MISSED_GRACE_MINUTES } from './adherenceStore.js';

function dayKeysLastNDays(n) {
  const keys = [];
  for (let i = 0; i < n; i += 1) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    keys.push(dateKeyLocal(d));
  }
  return keys;
}

function expectedTasksCount(disease) {
  return routineData[disease]?.routines?.length ?? 0;
}

function completedCountForDay(state, disease, dayKey) {
  const routines = routineData[disease]?.routines ?? [];
  const map = state.completions[dayKey] || {};
  let n = 0;
  routines.forEach((_, index) => {
    const key = `${disease}-${index}`;
    if (map[key]) n += 1;
  });
  return n;
}

function missedYesterday(state, disease) {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const dk = dateKeyLocal(yesterday);
  const routines = routineData[disease]?.routines ?? [];
  const map = state.completions[dk] || {};
  let missed = 0;
  routines.forEach((item, index) => {
    const key = `${disease}-${index}`;
    if (map[key]) return;
    const sched = parseScheduleToMinutes(item.time);
    if (sched == null) return;
    // If never logged for yesterday, count as missed (full day passed)
    missed += 1;
  });
  return missed;
}

/**
 * @returns {{ id: string, severity: 'info'|'warn'|'good', title: string, detail: string }[]}
 */
export function generateInsights(state) {
  const disease = state.profile?.disease ?? '';
  const insights = [];
  const expected = expectedTasksCount(disease);
  if (expected === 0) return insights;

  const keys7 = dayKeysLastNDays(7);
  let totalExpected = 0;
  let totalDone = 0;
  keys7.forEach((dk) => {
    totalExpected += expected;
    totalDone += completedCountForDay(state, disease, dk);
  });
  const rate7 = totalExpected > 0 ? Math.round((totalDone / totalExpected) * 100) : 0;

  if (rate7 >= 85) {
    insights.push({
      id: 'streak-strong',
      severity: 'good',
      title: 'Strong weekly adherence',
      detail: `About ${rate7}% of scheduled tasks were completed in the last 7 days. Keep this rhythm—it supports steadier outcomes.`,
    });
  } else if (rate7 < 55) {
    insights.push({
      id: 'risk-low-adherence',
      severity: 'warn',
      title: 'Adherence needs attention',
      detail: `Only ~${rate7}% of planned tasks were logged last week. Try aligning doses with meals or a simple daily routine you already follow.`,
    });
  } else {
    insights.push({
      id: 'steady',
      severity: 'info',
      title: 'Room to improve consistency',
      detail: `You're near ${rate7}% completion over 7 days. Logging doses right after you take them helps spot patterns early.`,
    });
  }

  const missY = missedYesterday(state, disease);
  if (missY >= 2) {
    insights.push({
      id: 'missed-cluster',
      severity: 'warn',
      title: 'Several tasks were not logged yesterday',
      detail:
        'Missed logs often correlate with busy evenings or travel. Consider shared reminders so a caregiver gets a heads-up.',
    });
  }

  // Today's overdue (simple check)
  const todayKey = dateKeyLocal();
  const routines = routineData[disease]?.routines ?? [];
  const map = state.completions[todayKey] || {};
  let overdue = 0;
  const now = minutesNowLocal();
  routines.forEach((item, index) => {
    const key = `${disease}-${index}`;
    if (map[key]) return;
    const sched = parseScheduleToMinutes(item.time);
    if (sched == null) return;
    if (now > sched + MISSED_GRACE_MINUTES) overdue += 1;
  });
  if (overdue >= 1) {
    insights.push({
      id: 'overdue-today',
      severity: 'warn',
      title: `${overdue} scheduled item(s) may need follow-up`,
      detail:
        'Open your routine and mark doses when taken, or reschedule with your clinician if the plan changed.',
    });
  }

  insights.push({
    id: 'privacy-note',
    severity: 'info',
    title: 'Insights run on your device',
    detail:
      'These tips use only data saved in this browser—not a substitute for medical advice.',
  });

  return insights;
}
