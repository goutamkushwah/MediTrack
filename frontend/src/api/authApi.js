import { apiUrl } from './config.js';
import { authFetch } from './authFetch.js';

/** FastAPI `detail`: string, list of {msg}, or other — returns a line of text or null. */
function formatDetail(detail) {
  if (detail == null) return null;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    const parts = detail.map((d) =>
      typeof d === 'object' && d && 'msg' in d ? String(d.msg) : String(d),
    );
    const joined = parts.filter(Boolean).join(', ');
    return joined || null;
  }
  if (typeof detail === 'object' && detail && 'message' in detail) {
    return String(detail.message);
  }
  return null;
}

async function readJsonBody(res) {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { _nonJson: true, _text: text.trim().slice(0, 400) };
  }
}

function messageFromFailedResponse(res, data) {
  const fromDetail = formatDetail(data?.detail);
  if (fromDetail) return fromDetail;

  if (res.status === 401) return 'Invalid email or password.';
  if (res.status === 403) return 'Access denied.';
  if (res.status === 404) {
    return 'API not found (404). Run the backend on port 5055 and use "npm run dev" so /api is proxied, or set VITE_API_URL to your API base.';
  }
  if (res.status === 409) return 'An account with this email already exists.';
  if (res.status >= 502 && res.status <= 504) {
    return 'API is not responding (bad gateway / unavailable). Start FastAPI: cd backend && .venv\\Scripts\\python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 5055';
  }
  if (res.status >= 500) {
    return `Server error (${res.status}). Check the backend terminal for tracebacks.`;
  }

  if (data?._nonJson && data._text) {
    const t = data._text;
    if (t.startsWith('<!') || t.toLowerCase().startsWith('<html')) {
      return 'The server returned a web page instead of JSON — usually the API is not running or the URL is wrong. Start the backend on port 5055.';
    }
    return t.length > 160 ? `${t.slice(0, 160)}…` : t;
  }

  const label = [res.status, res.statusText].filter(Boolean).join(' ').trim();
  return label
    ? `Request failed (HTTP ${label}). Start the mediTrack API if it is not running.`
    : 'Request failed. Start the mediTrack API if it is not running.';
}

async function fetchJsonOrThrow(url, options) {
  let res;
  try {
    res = await fetch(url, options);
  } catch (err) {
    const msg =
      err instanceof TypeError
        ? 'Network error — cannot reach the API. Start the backend on 127.0.0.1:5055 and use "npm run dev" (Vite proxies /api), or set VITE_API_URL.'
        : err instanceof Error
          ? err.message
          : 'Network error';
    throw new Error(msg);
  }
  const data = await readJsonBody(res);
  if (!res.ok) {
    throw new Error(messageFromFailedResponse(res, data));
  }
  return data;
}

/** @returns {Promise<object>} */
export async function getMe() {
  let res;
  try {
    res = await authFetch('/api/v1/auth/me');
  } catch (err) {
    const msg =
      err instanceof TypeError
        ? 'Network error — cannot reach the API.'
        : err instanceof Error
          ? err.message
          : 'Network error';
    throw new Error(msg);
  }
  const data = await readJsonBody(res);
  if (!res.ok) throw new Error(messageFromFailedResponse(res, data));
  return data;
}

/** @returns {Promise<{ access_token: string, token_type: string, user: object }>} */
export async function postRegister(body) {
  return fetchJsonOrThrow(apiUrl('/api/v1/auth/register'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

/** @returns {Promise<{ access_token: string, token_type: string, user: object }>} */
export async function postLogin(body) {
  return fetchJsonOrThrow(apiUrl('/api/v1/auth/login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}
