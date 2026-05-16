/**
 * Parse 24-hour "HH:mm" or "H:mm" to minutes from midnight (local).
 */
export function parseHHmm24ToMinutes(s) {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(s || '').trim());
  if (!m) return null;
  return Number.parseInt(m[1], 10) * 60 + Number.parseInt(m[2], 10);
}

/**
 * Parse schedule strings like "8:00 AM" to minutes from midnight (local).
 */
export function parseScheduleToMinutes(timeStr) {
  if (!timeStr || typeof timeStr !== 'string') return null;
  const m = timeStr.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return null;
  let h = Number.parseInt(m[1], 10);
  const mins = Number.parseInt(m[2], 10);
  const ap = m[3].toUpperCase();
  if (ap === 'PM' && h !== 12) h += 12;
  if (ap === 'AM' && h === 12) h = 0;
  return h * 60 + mins;
}

/** Accepts "8:00 AM" style or 24h "14:30" from inputs. */
export function parseRoutineTimeToMinutes(timeStr) {
  const ampm = parseScheduleToMinutes(timeStr);
  if (ampm != null) return ampm;
  return parseHHmm24ToMinutes(timeStr);
}

export function minutesNowLocal() {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}

export function formatMinutesAsClock(totalMinutes) {
  let h = Math.floor(totalMinutes / 60) % 24;
  const m = totalMinutes % 60;
  const ap = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${ap}`;
}

/** Split minutes from midnight into 12-hour clock parts for alarm time pickers. */
export function splitMinutesToClock12(totalMinutes) {
  const normalized = ((totalMinutes % (24 * 60)) + 24 * 60) % (24 * 60);
  const h24 = Math.floor(normalized / 60);
  const minute = normalized % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const hour12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return { hour12, minute, period };
}

/** Combine 12-hour clock parts to minutes from midnight. */
export function minutesFromClock12(hour12, minute, period) {
  const h = Number(hour12);
  const m = Number(minute);
  const ap = String(period || 'AM').toUpperCase();
  if (!Number.isFinite(h) || h < 1 || h > 12) return null;
  if (!Number.isFinite(m) || m < 0 || m > 59) return null;
  let h24 = h % 12;
  if (ap === 'PM') h24 += 12;
  if (ap === 'AM' && h === 12) h24 = 0;
  return h24 * 60 + m;
}

/** Format minutes from midnight as 24-hour `HH:mm` for internal state. */
export function hhmm24FromMinutes(totalMinutes) {
  const mins = ((totalMinutes % (24 * 60)) + 24 * 60) % (24 * 60);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Local calendar date key YYYY-MM-DD */
export function dateKeyLocal(d = new Date()) {
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${mo}-${day}`;
}

/** JS `Date#getDay()`: Sunday = 0 … Saturday = 6. */
export const ROUTINE_WEEKDAY_ORDER = [0, 1, 2, 3, 4, 5, 6];

export const ROUTINE_WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Monday-first order for weekday pickers. */
export const ROUTINE_WEEKDAY_TOGGLE_ORDER = [1, 2, 3, 4, 5, 6, 0];

/**
 * Normalize selected weekdays to sorted unique integers 0–6.
 * Empty or invalid → all days (default for new routines / bad data).
 */
export function normalizeRoutineWeekdays(input) {
  const all = [...ROUTINE_WEEKDAY_ORDER];
  if (!Array.isArray(input) || input.length === 0) return all;
  const set = new Set();
  for (const x of input) {
    const n = Number(x);
    if (Number.isInteger(n) && n >= 0 && n <= 6) set.add(n);
  }
  if (set.size === 0) return all;
  return [...set].sort((a, b) => a - b);
}

/** Missing `weekdays` on older saved routines → every day. */
export function routineWeekdaysEffective(weekdays) {
  if (weekdays == null) return [...ROUTINE_WEEKDAY_ORDER];
  return normalizeRoutineWeekdays(weekdays);
}

export function routineAppliesTodayLocal(weekdays, date = new Date()) {
  return routineWeekdaysEffective(weekdays).includes(date.getDay());
}

export function formatRoutineWeekdaysSummary(weekdays) {
  const eff = routineWeekdaysEffective(weekdays);
  if (eff.length === 7) return 'Every day';
  if (eff.length === 5 && [1, 2, 3, 4, 5].every((d) => eff.includes(d))) return 'Mon–Fri';
  if (eff.length === 2 && eff.includes(0) && eff.includes(6)) return 'Weekends';
  return eff.map((d) => ROUTINE_WEEKDAY_LABELS[d]).join(', ');
}
