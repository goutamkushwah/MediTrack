import { apiUrl } from './config.js';

async function parseJsonResponse(res) {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** GET full adherence state (profile + completions). */
export async function fetchAdherenceState() {
  const res = await fetch(apiUrl('/api/v1/adherence/state'));
  if (!res.ok) throw new Error(`GET state failed: ${res.status}`);
  return parseJsonResponse(res);
}

/** PUT profile fields. */
export async function putAdherenceProfile(partial) {
  const res = await fetch(apiUrl('/api/v1/adherence/profile'), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(partial),
  });
  if (!res.ok) throw new Error(`PUT profile failed: ${res.status}`);
  return parseJsonResponse(res);
}

/** POST task completion for a calendar day (optional Routine AI / medicine_id fields). */
export async function postAdherenceComplete(bodyIn) {
  const {
    disease,
    index,
    date_key,
    task_key,
    medicine_id,
    status,
    detected_by_ai,
    completed_at,
    confidence_score,
    adherence_status,
  } = bodyIn;
  const body = { disease, index: index ?? 0, date_key };
  if (task_key) body.task_key = task_key;
  if (medicine_id != null) body.medicine_id = medicine_id;
  if (status != null) body.status = status;
  if (detected_by_ai != null) body.detected_by_ai = detected_by_ai;
  if (completed_at != null) body.completed_at = completed_at;
  if (confidence_score != null) body.confidence_score = confidence_score;
  if (adherence_status != null) body.adherence_status = adherence_status;
  const res = await fetch(apiUrl('/api/v1/adherence/complete'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`POST complete failed: ${res.status}`);
  return parseJsonResponse(res);
}
