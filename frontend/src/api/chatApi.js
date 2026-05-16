import { apiUrl, isBackendConfigured } from './config.js';

async function parseJson(res) {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/**
 * Assistant reply from FastAPI (rule-based). Returns null if API unavailable.
 */
export async function postChatMessage(message, pathname = '') {
  if (!isBackendConfigured()) return null;
  const res = await fetch(apiUrl('/api/v1/chat'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, pathname }),
  });
  if (!res.ok) return null;
  const data = await parseJson(res);
  return data?.reply ?? null;
}
