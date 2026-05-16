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

export async function doctorListPatients(q = '') {
  const qs = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
  const res = await authFetch(`/api/v1/doctor/patients${qs}`);
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}

export async function doctorPatientSummary(patientUserId) {
  const res = await authFetch(`/api/v1/doctor/patients/${patientUserId}/summary`);
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}

export async function doctorListPrescriptions(patientUserId) {
  const res = await authFetch(`/api/v1/doctor/patients/${patientUserId}/prescriptions`);
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}

export async function doctorCreatePrescription(patientUserId, body) {
  const res = await authFetch(`/api/v1/doctor/patients/${patientUserId}/prescriptions`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}

export async function doctorUpdatePrescription(rxId, body) {
  const res = await authFetch(`/api/v1/doctor/prescriptions/${rxId}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  });
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}

export async function doctorCreateAppointment(patientUserId, body) {
  const res = await authFetch(`/api/v1/doctor/patients/${patientUserId}/appointments`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}

export async function doctorUpdateAppointment(apptId, body) {
  const res = await authFetch(`/api/v1/doctor/appointments/${apptId}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  });
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}

export async function doctorUpdateReminder(remId, body) {
  const res = await authFetch(`/api/v1/doctor/reminders/${remId}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  });
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}

export async function doctorListAppointments(patientUserId) {
  const res = await authFetch(`/api/v1/doctor/patients/${patientUserId}/appointments`);
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}

export async function doctorListReminders(patientUserId) {
  const res = await authFetch(`/api/v1/doctor/patients/${patientUserId}/reminders`);
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}

export async function doctorCreateReminder(patientUserId, body) {
  const res = await authFetch(`/api/v1/doctor/patients/${patientUserId}/reminders`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}

export async function doctorListReports(patientUserId) {
  const res = await authFetch(`/api/v1/doctor/patients/${patientUserId}/reports`);
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}

export async function doctorListDoseLogs(patientUserId) {
  const res = await authFetch(`/api/v1/doctor/patients/${patientUserId}/dose-logs`);
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}

export async function doctorEmergencyList(openOnly = true) {
  const res = await authFetch(`/api/v1/doctor/emergency-alerts?open_only=${openOnly ? 'true' : 'false'}`);
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}

export async function doctorAckEmergency(alertId) {
  const res = await authFetch(`/api/v1/doctor/emergency-alerts/${alertId}/ack`, { method: 'POST' });
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}

export async function doctorSendPatientAlert(patientUserId, body) {
  const res = await authFetch(`/api/v1/doctor/patients/${patientUserId}/alerts`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}

export async function doctorUploadReport(patientUserId, file, title = '') {
  const fd = new FormData();
  fd.append('file', file);
  fd.append('title', title);
  const res = await authFetch(`/api/v1/doctor/patients/${patientUserId}/reports`, {
    method: 'POST',
    body: fd,
  });
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed');
  return data;
}

export async function doctorDownloadReportFile(reportId) {
  const res = await authFetch(`/api/v1/doctor/reports/${reportId}/file`);
  if (!res.ok) {
    const t = await res.text();
    let msg = 'Download failed';
    try {
      const d = JSON.parse(t);
      if (typeof d?.detail === 'string') msg = d.detail;
    } catch {
      if (t) msg = t.slice(0, 120);
    }
    throw new Error(msg);
  }
  return res.blob();
}
