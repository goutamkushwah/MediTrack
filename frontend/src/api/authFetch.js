import { apiUrl } from './config.js';
import { getAccessToken } from '../auth/session.js';

export async function authFetch(path, options = {}) {
  const token = getAccessToken();
  const headers = new Headers(options.headers || {});
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (options.body && typeof options.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(apiUrl(path.startsWith('/') ? path : `/${path}`), { ...options, headers });
}
