import { dateKeyLocal, normalizeRoutineWeekdays } from './timeUtils.js';

export const ADHERENCE_STORAGE_KEY = 'meditrack-adherence-v1';

/** Grace period after scheduled time before we treat a dose as "missed" (minutes). */
export const MISSED_GRACE_MINUTES = 75;

const defaultState = () => ({
  version: 1,
  profile: {
    name: '',
    age: null,
    disease: '',
  },
  /** dateKey -> taskKey -> { at: ISO timestamp } */
  completions: {},
  /** disease name -> list of { id, task, time, weekdays? } — weekdays: 0=Sun … 6=Sat; omitted = all days */
  customRoutinesByDisease: {},
});

function safeParse(json) {
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export function loadAdherenceState() {
  if (typeof window === 'undefined') return defaultState();
  try {
    const raw = window.localStorage.getItem(ADHERENCE_STORAGE_KEY);
    if (!raw) return defaultState();
    const data = safeParse(raw);
    if (!data || typeof data !== 'object') return defaultState();
    const mergedProfile = { ...defaultState().profile, ...(data.profile || {}) };
    const ageNum = Number.parseInt(String(mergedProfile.age), 10);
    mergedProfile.age =
      Number.isFinite(ageNum) && ageNum >= 1 && ageNum <= 120 ? ageNum : null;

    return {
      ...defaultState(),
      ...data,
      profile: mergedProfile,
      completions: typeof data.completions === 'object' && data.completions ? data.completions : {},
      customRoutinesByDisease:
        typeof data.customRoutinesByDisease === 'object' && data.customRoutinesByDisease
          ? data.customRoutinesByDisease
          : {},
    };
  } catch {
    return defaultState();
  }
}

export function saveAdherenceState(state) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ADHERENCE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* quota / private mode */
  }
}

/** Merge server JSON into the same shape as localStorage (used after API sync). */
export function applyServerState(apiPayload) {
  if (!apiPayload || typeof apiPayload !== 'object') return defaultState();
  const prev = loadAdherenceState();
  const mergedProfile = { ...defaultState().profile, ...(apiPayload.profile || {}) };
  const ageNum = Number.parseInt(String(mergedProfile.age), 10);
  mergedProfile.age =
    Number.isFinite(ageNum) && ageNum >= 1 && ageNum <= 120 ? ageNum : null;

  const state = {
    version: apiPayload.version ?? 1,
    profile: mergedProfile,
    completions:
      typeof apiPayload.completions === 'object' && apiPayload.completions
        ? apiPayload.completions
        : {},
    customRoutinesByDisease: prev.customRoutinesByDisease || {},
  };
  saveAdherenceState(state);
  return state;
}

export function updateProfile(partial) {
  const state = loadAdherenceState();
  state.profile = { ...state.profile, ...partial };
  saveAdherenceState(state);
  return state;
}

export function markTaskCompletedByKey(taskKey) {
  const state = loadAdherenceState();
  const day = dateKeyLocal();
  if (!state.completions[day]) state.completions[day] = {};
  state.completions[day][taskKey] = { at: new Date().toISOString() };
  saveAdherenceState(state);
  return state;
}

export function markTaskCompleted(disease, index) {
  return markTaskCompletedByKey(`${disease}-${index}`);
}

function genRoutineId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID().replace(/-/g, '').slice(0, 10);
  }
  return `r${Date.now().toString(36)}`;
}

export function addCustomRoutine(disease, { task, time, weekdays }) {
  if (!disease) return loadAdherenceState();
  const state = loadAdherenceState();
  const by = { ...(state.customRoutinesByDisease || {}) };
  const list = Array.isArray(by[disease]) ? [...by[disease]] : [];
  list.push({
    id: genRoutineId(),
    task: String(task).trim(),
    time: String(time).trim(),
    weekdays: normalizeRoutineWeekdays(weekdays),
  });
  by[disease] = list;
  state.customRoutinesByDisease = by;
  saveAdherenceState(state);
  return state;
}

export function removeCustomRoutine(disease, id) {
  const state = loadAdherenceState();
  const by = { ...(state.customRoutinesByDisease || {}) };
  if (!by[disease]) return state;
  by[disease] = by[disease].filter((r) => r.id !== id);
  state.customRoutinesByDisease = by;
  saveAdherenceState(state);
  return state;
}

export function isTaskCompletedForDay(taskKey, dayKey, state = loadAdherenceState()) {
  return Boolean(state.completions[dayKey]?.[taskKey]);
}

export function getCompletionsForDay(dayKey, state = loadAdherenceState()) {
  return state.completions[dayKey] || {};
}
