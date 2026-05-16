import { apiUrl } from './config.js';

async function parseJson(res) {
  const t = await res.text();
  if (!t) return null;
  try {
    return JSON.parse(t);
  } catch {
    return null;
  }
}

export async function fetchRoutineMedicines(disease) {
  const q = new URLSearchParams({ disease });
  const res = await fetch(apiUrl(`/api/v1/routine-workspace/medicines?${q}`));
  if (!res.ok) throw new Error(`medicines ${res.status}`);
  return parseJson(res);
}

export async function createRoutineMedicine(body) {
  const res = await fetch(apiUrl('/api/v1/routine-workspace/medicines'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`create medicine ${res.status}`);
  return parseJson(res);
}

export async function updateRoutineMedicine(id, body) {
  const res = await fetch(apiUrl(`/api/v1/routine-workspace/medicines/${id}`), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`update medicine ${res.status}`);
  return parseJson(res);
}

export async function deleteRoutineMedicine(id) {
  const res = await fetch(apiUrl(`/api/v1/routine-workspace/medicines/${id}`), { method: 'DELETE' });
  if (!res.ok) throw new Error(`delete medicine ${res.status}`);
  return parseJson(res);
}

export async function fetchRoutineProgress(disease, days, anchor) {
  const q = new URLSearchParams({ disease, days: String(days), anchor });
  const res = await fetch(apiUrl(`/api/v1/routine-workspace/progress?${q}`));
  if (!res.ok) throw new Error(`progress ${res.status}`);
  return parseJson(res);
}

export async function fetchRoutineDayStatus(disease, dateKey, clientToday, nowMinutes) {
  const q = new URLSearchParams({
    disease,
    date_key: dateKey,
    client_today: clientToday,
    now_minutes: String(nowMinutes),
  });
  const res = await fetch(apiUrl(`/api/v1/routine-workspace/day-status?${q}`));
  if (!res.ok) throw new Error(`day-status ${res.status}`);
  return parseJson(res);
}

export async function postRoutineAlarmEvent(body) {
  const res = await fetch(apiUrl('/api/v1/routine-workspace/alarm-events'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`alarm-event ${res.status}`);
  return parseJson(res);
}

export async function postRoutineSms(body) {
  const res = await fetch(apiUrl('/api/v1/routine-workspace/notifications/sms'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`sms ${res.status}`);
  return parseJson(res);
}

export async function postCaretakerMissed(body) {
  const res = await fetch(apiUrl('/api/v1/routine-workspace/notifications/caretaker-missed'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`caretaker sms ${res.status}`);
  return parseJson(res);
}
