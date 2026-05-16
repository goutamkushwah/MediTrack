import { authFetch } from './authFetch.js';

async function parseJson(res) {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** @returns {Promise<Array>} */
export async function alertsListMine({ limit = 100, unreadOnly = false } = {}) {
  const q = new URLSearchParams();
  if (limit) q.set('limit', String(limit));
  if (unreadOnly) q.set('unread_only', 'true');
  const qs = q.toString() ? `?${q.toString()}` : '';
  const res = await authFetch(`/api/v1/alerts/me${qs}`);
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}

/** @returns {Promise<{ count: number }>} */
export async function alertsUnreadCount() {
  const res = await authFetch('/api/v1/alerts/me/unread-count');
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}

export async function alertsMarkRead(alertId) {
  const res = await authFetch(`/api/v1/alerts/me/${alertId}/read`, { method: 'PATCH' });
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}

export async function alertsMarkAllRead() {
  const res = await authFetch('/api/v1/alerts/me/read-all', { method: 'POST' });
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}
