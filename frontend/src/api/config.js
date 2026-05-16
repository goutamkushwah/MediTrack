/**
 * API base URL. Leave empty in dev/preview to use Vite proxy → FastAPI on :5055.
 * Production: leave unset to use same origin (e.g. FastAPI serves `frontend/dist` on :5055).
 * Or set VITE_API_URL=https://your-api.example.com when the API is on another host.
 */
export function getApiBase() {
  const raw = import.meta.env.VITE_API_URL;
  if (raw == null || String(raw).trim() === '') return '';
  return String(raw).replace(/\/$/, '');
}

/** True when the app should call the FastAPI backend (relative / same-origin or explicit base). */
export function isBackendConfigured() {
  const raw = import.meta.env.VITE_API_URL;
  if (raw == null || String(raw).trim() === '') return true;
  return Boolean(getApiBase());
}

/**
 * Adherence GET/PUT/POST only. Set `VITE_DISABLE_ADHERENCE_API=true` in `.env.local` when running
 * `npm run dev` without FastAPI on :5055 — avoids Vite proxy ECONNREFUSED noise (chat/auth unchanged).
 */
export function isAdherenceApiEnabled() {
  const off = import.meta.env.VITE_DISABLE_ADHERENCE_API;
  if (off === true || off === 'true' || off === '1') return false;
  return isBackendConfigured();
}

export function apiUrl(path) {
  const p = path.startsWith('/') ? path : `/${path}`;
  const base = getApiBase();
  if (base) return `${base}${p}`;
  return p;
}
