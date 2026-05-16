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

export async function adminAnalytics() {
  const res = await authFetch('/api/v1/admin/analytics');
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}

export async function adminListUsers(q = '', role = '') {
  const p = new URLSearchParams();
  if (q.trim()) p.set('q', q.trim());
  if (role.trim()) p.set('role', role.trim());
  const qs = p.toString() ? `?${p.toString()}` : '';
  const res = await authFetch(`/api/v1/admin/users${qs}`);
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}

export async function adminSetRole(userId, role) {
  const res = await authFetch(`/api/v1/admin/users/${userId}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  });
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}

export async function adminSetSuspend(userId, suspend) {
  const res = await authFetch(`/api/v1/admin/users/${userId}/suspend`, {
    method: 'PATCH',
    body: JSON.stringify({ suspend }),
  });
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}

export async function adminDeleteUser(userId) {
  const res = await authFetch(`/api/v1/admin/users/${userId}`, { method: 'DELETE' });
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}
