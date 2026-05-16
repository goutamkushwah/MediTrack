import { authFetch } from './authFetch.js';

async function parseJson(res) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data.detail || data.message || res.statusText || 'Request failed';
    throw new Error(typeof msg === 'string' ? msg : JSON.stringify(msg));
  }
  return data;
}

export function fetchHealthDashboard() {
  return authFetch('/api/v1/health/dashboard').then(parseJson);
}

export function fetchHealthReports() {
  return authFetch('/api/v1/health/reports').then(parseJson);
}

export function fetchHealthReport(id) {
  return authFetch(`/api/v1/health/reports/${id}`).then(parseJson);
}

export function reportFileUrl(id) {
  return `/api/v1/health/reports/${id}/file`;
}

export function uploadHealthReports({
  files,
  title,
  reportType,
  autoProcess = true,
  notifyCareTeam = true,
}) {
  const fd = new FormData();
  files.forEach((f) => fd.append('files', f));
  if (title) fd.append('title', title);
  fd.append('report_type', reportType || 'lab');
  fd.append('auto_process', autoProcess ? 'true' : 'false');
  fd.append('notify_care_team', notifyCareTeam ? 'true' : 'false');
  return authFetch('/api/v1/health/reports/upload', { method: 'POST', body: fd }).then(parseJson);
}

export function processHealthReport(id, { notifyCareTeam = true } = {}) {
  const q = notifyCareTeam ? '' : '?notify_care_team=false';
  return authFetch(`/api/v1/health/reports/${id}/process${q}`, { method: 'POST' }).then(parseJson);
}

export function notifyHealthCareTeam(reportId) {
  return authFetch(`/api/v1/health/reports/${reportId}/notify-care-team`, { method: 'POST' }).then(
    parseJson,
  );
}

export function fetchHealthScore() {
  return authFetch('/api/v1/health/score').then(parseJson);
}

export function fetchHealthAlerts(limit = 50) {
  return authFetch(`/api/v1/health/alerts?limit=${limit}`).then(parseJson);
}

export function fetchEmergencyContacts() {
  return authFetch('/api/v1/health/emergency-contacts').then(parseJson);
}

export function createEmergencyContact(body) {
  return authFetch('/api/v1/health/emergency-contacts', {
    method: 'POST',
    body: JSON.stringify(body),
  }).then(parseJson);
}

export function deleteEmergencyContact(id) {
  return authFetch(`/api/v1/health/emergency-contacts/${id}`, { method: 'DELETE' }).then(parseJson);
}

export function fetchDoctorPatientHealth(patientUserId) {
  return authFetch(`/api/v1/health/patients/${patientUserId}/dashboard`).then(parseJson);
}
