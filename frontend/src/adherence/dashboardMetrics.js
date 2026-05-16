/**
 * Derive dashboard numbers from adherence store + routine definitions.
 */

import { routineData } from '../data/routineData.js';
import { dateKeyLocal, minutesNowLocal, parseScheduleToMinutes } from './timeUtils.js';
import { MISSED_GRACE_MINUTES } from './adherenceStore.js';

function completedToday(state, disease) {
  const dk = dateKeyLocal();
  const routines = routineData[disease]?.routines ?? [];
  const map = state.completions[dk] || {};
  let done = 0;
  routines.forEach((_, index) => {
    if (map[`${disease}-${index}`]) done += 1;
  });
  return { done, total: routines.length };
}

function rollingAdherencePercent(state, disease, days = 7) {
  const routines = routineData[disease]?.routines ?? [];
  const expectedPerDay = routines.length;
  if (expectedPerDay === 0) return 0;
  let totalExpected = 0;
  let totalDone = 0;
  for (let i = 0; i < days; i += 1) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dk = dateKeyLocal(d);
    totalExpected += expectedPerDay;
    const map = state.completions[dk] || {};
    routines.forEach((_, index) => {
      if (map[`${disease}-${index}`]) totalDone += 1;
    });
  }
  return totalExpected > 0 ? Math.round((totalDone / totalExpected) * 100) : 0;
}

/** Next incomplete task time today, or first tomorrow label */
export function nextReminderLabel(state, disease) {
  const routines = routineData[disease]?.routines ?? [];
  if (!disease || routines.length === 0) {
    return '—';
  }
  const dk = dateKeyLocal();
  const map = state.completions[dk] || {};
  const now = minutesNowLocal();

  let best = null;
  routines.forEach((item, index) => {
    if (map[`${disease}-${index}`]) return;
    const mins = parseScheduleToMinutes(item.time);
    if (mins == null) return;
    if (mins >= now && (best === null || mins < best.mins)) {
      best = { mins, label: item.time, task: item.task };
    }
  });

  if (best) return `${best.label} · ${best.task}`;

  const incomplete = routines.some((_, index) => !map[`${disease}-${index}`]);
  if (incomplete) return 'Catch up today — pending tasks below';
  return 'All tasks logged for today ✓';
}

export function buildDashboardStats(state) {
  const disease = state.profile?.disease ?? '';
  const routines = routineData[disease]?.routines ?? [];
  const hasSchedule = Boolean(disease && routines.length > 0);

  const { done, total } = completedToday(state, disease);
  const adherence = rollingAdherencePercent(state, disease, 7);

  const dk = dateKeyLocal();
  const map = state.completions[dk] || {};
  const now = minutesNowLocal();
  let pendingSoon = 0;
  routines.forEach((item, index) => {
    if (map[`${disease}-${index}`]) return;
    const mins = parseScheduleToMinutes(item.time);
    if (mins == null) return;
    if (mins >= now && mins - now <= 60) pendingSoon += 1;
  });

  let missedToday = 0;
  routines.forEach((item, index) => {
    if (map[`${disease}-${index}`]) return;
    const mins = parseScheduleToMinutes(item.time);
    if (mins == null) return;
    if (now > mins + MISSED_GRACE_MINUTES) missedToday += 1;
  });

  return [
    {
      title: '💊 Tasks logged today',
      value: hasSchedule && total ? `${done} / ${total}` : '—',
    },
    {
      title: '⏰ Next focus',
      value: hasSchedule ? nextReminderLabel(state, disease) : '—',
    },
    {
      title: '📊 7-day adherence',
      value: hasSchedule ? `${adherence}%` : '—',
    },
    {
      title: '🚶 Status',
      value: !hasSchedule
        ? '—'
        : missedToday > 0
          ? `${missedToday} possibly overdue`
          : pendingSoon > 0
            ? `${pendingSoon} due within 1 hr`
            : 'On track',
    },
  ];
}

export function getAlertBanner(state) {
  const disease = state.profile?.disease ?? '';
  const dk = dateKeyLocal();
  const routines = routineData[disease]?.routines ?? [];
  const map = state.completions[dk] || {};
  const now = minutesNowLocal();

  const missed = [];
  routines.forEach((item, index) => {
    if (map[`${disease}-${index}`]) return;
    const mins = parseScheduleToMinutes(item.time);
    if (mins == null) return;
    if (now > mins + MISSED_GRACE_MINUTES) {
      missed.push(item.task);
    }
  });

  if (missed.length > 0) {
    return {
      type: 'danger',
      title: 'Missed or unlogged doses',
      body: `${missed.slice(0, 3).join(', ')}${missed.length > 3 ? '…' : ''} — log in Routine or notify a caregiver.`,
    };
  }

  const soon = [];
  routines.forEach((item, index) => {
    if (map[`${disease}-${index}`]) return;
    const mins = parseScheduleToMinutes(item.time);
    if (mins == null) return;
    if (mins > now && mins - now <= 45) {
      soon.push(`${item.task} (${item.time})`);
    }
  });

  if (soon.length > 0) {
    return {
      type: 'info',
      title: 'Upcoming reminders',
      body: soon.slice(0, 2).join(' · '),
    };
  }

  return null;
}
