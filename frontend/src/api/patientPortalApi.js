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

export async function patientListDoctors() {
  const res = await authFetch('/api/v1/patient/doctors');
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}

export async function patientListPrescriptions() {
  const res = await authFetch('/api/v1/patient/prescriptions');
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}

export async function patientListReminders() {
  const res = await authFetch('/api/v1/patient/reminders');
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}

export async function patientListAppointments() {
  const res = await authFetch('/api/v1/patient/appointments');
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}

export async function patientBookAppointment(body) {
  const res = await authFetch('/api/v1/patient/appointments', {
    method: 'POST',
    body: JSON.stringify(body),
  });
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}

export async function patientListReports() {
  const res = await authFetch('/api/v1/patient/reports');
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}

export async function patientUploadReport(file, title = '') {
  const fd = new FormData();
  fd.append('file', file);
  fd.append('title', title);
  const res = await authFetch('/api/v1/patient/reports', { method: 'POST', body: fd });
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}

export async function patientListDoseLogs() {
  const res = await authFetch('/api/v1/patient/dose-logs');
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}

export async function patientLogDose(body) {
  const res = await authFetch('/api/v1/patient/dose-logs', {
    method: 'POST',
    body: JSON.stringify(body),
  });
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}

export async function patientSos(message) {
  const res = await authFetch('/api/v1/patient/sos', {
    method: 'POST',
    body: JSON.stringify({ message: message || 'Emergency SOS' }),
  });
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}

export function patientPrescriptionDownloadUrl(rxId) {
  return `/api/v1/patient/prescriptions/${rxId}/download`;
}

export function patientReportDownloadUrl(reportId) {
  return `/api/v1/patient/reports/${reportId}/file`;
}
