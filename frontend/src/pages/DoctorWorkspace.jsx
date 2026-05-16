import { useCallback, useEffect, useState } from 'react';
import Navbar from '../components/Navbar.jsx';
import Button from '../components/Button.jsx';
import {
  doctorAckEmergency,
  doctorCreateAppointment,
  doctorCreatePrescription,
  doctorCreateReminder,
  doctorDownloadReportFile,
  doctorEmergencyList,
  doctorListAppointments,
  doctorListDoseLogs,
  doctorListPatients,
  doctorListPrescriptions,
  doctorListReminders,
  doctorListReports,
  doctorPatientSummary,
  doctorSendPatientAlert,
  doctorUpdateAppointment,
  doctorUpdatePrescription,
  doctorUpdateReminder,
  doctorUploadReport,
} from '../api/doctorApi.js';
import '../styles/dashboard.css';
import '../components/RegisterForm.css';

function DoctorRxEditor({ rx, onDone, setErr }) {
  const [medication_name, setMedicationName] = useState(rx.medication_name);
  const [dosage_notes, setDosageNotes] = useState(rx.dosage_notes || '');
  useEffect(() => {
    setMedicationName(rx.medication_name);
    setDosageNotes(rx.dosage_notes || '');
  }, [rx.id, rx.medication_name, rx.dosage_notes]);
  const save = async (e) => {
    e.preventDefault();
    try {
      await doctorUpdatePrescription(rx.id, { medication_name, dosage_notes });
      await onDone();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Update failed');
    }
  };
  return (
    <form className="register-form" style={{ marginTop: 10 }} onSubmit={save}>
      <input
        value={medication_name}
        onChange={(e) => setMedicationName(e.target.value)}
        aria-label="Medication name"
      />
      <textarea
        value={dosage_notes}
        onChange={(e) => setDosageNotes(e.target.value)}
        rows={2}
        style={{ padding: 10, borderRadius: 10, fontFamily: 'inherit' }}
        aria-label="Dosage notes"
      />
      <Button type="submit" variant="primary">
        Update prescription
      </Button>
    </form>
  );
}

function DoctorReminderEditor({ row, onDone, setErr }) {
  const [title, setTitle] = useState(row.title);
  const [cadence, setCadence] = useState(row.cadence || '');
  const [active, setActive] = useState(row.active !== false);
  useEffect(() => {
    setTitle(row.title);
    setCadence(row.cadence || '');
    setActive(row.active !== false);
  }, [row.id, row.title, row.cadence, row.active]);
  const save = async (e) => {
    e.preventDefault();
    try {
      await doctorUpdateReminder(row.id, { title, cadence, active });
      await onDone();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Update failed');
    }
  };
  return (
    <form className="register-form" style={{ marginTop: 10 }} onSubmit={save}>
      <input value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Reminder title" />
      <input value={cadence} onChange={(e) => setCadence(e.target.value)} aria-label="Cadence" />
      <label className="register-form__label" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
        Active
      </label>
      <Button type="submit" variant="primary">
        Save reminder
      </Button>
    </form>
  );
}

function DoctorAppointmentEditor({ row, onDone, setErr }) {
  const [status, setStatus] = useState(row.status || 'pending');
  const [purpose, setPurpose] = useState(row.purpose || '');
  const localIso = row.starts_at ? new Date(row.starts_at).toISOString().slice(0, 16) : '';
  const [startsLocal, setStartsLocal] = useState(localIso);
  useEffect(() => {
    setStatus(row.status || 'pending');
    setPurpose(row.purpose || '');
    setStartsLocal(row.starts_at ? new Date(row.starts_at).toISOString().slice(0, 16) : '');
  }, [row.id, row.status, row.purpose, row.starts_at]);
  const save = async (e) => {
    e.preventDefault();
    try {
      const body = { status, purpose };
      if (startsLocal) body.starts_at = new Date(startsLocal).toISOString();
      await doctorUpdateAppointment(row.id, body);
      await onDone();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Update failed');
    }
  };
  return (
    <form className="register-form" style={{ marginTop: 10 }} onSubmit={save}>
      <input
        type="datetime-local"
        value={startsLocal}
        onChange={(e) => setStartsLocal(e.target.value)}
        aria-label="Start time"
      />
      <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
        <option value="pending">pending</option>
        <option value="confirmed">confirmed</option>
        <option value="cancelled">cancelled</option>
      </select>
      <input value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="Purpose" />
      <Button type="submit" variant="primary">
        Save appointment
      </Button>
    </form>
  );
}

export default function DoctorWorkspace() {
  const [q, setQ] = useState('');
  const [patients, setPatients] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [summary, setSummary] = useState(null);
  const [rx, setRx] = useState([]);
  const [appts, setAppts] = useState([]);
  const [rems, setRems] = useState([]);
  const [reports, setReports] = useState([]);
  const [doses, setDoses] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [err, setErr] = useState('');
  const [medName, setMedName] = useState('');
  const [medNotes, setMedNotes] = useState('');
  const [remTitle, setRemTitle] = useState('');
  const [remCadence, setRemCadence] = useState('08:00 daily');
  const [docApptWhen, setDocApptWhen] = useState('');
  const [docApptPurpose, setDocApptPurpose] = useState('');
  const [patAlertTitle, setPatAlertTitle] = useState('');
  const [patAlertBody, setPatAlertBody] = useState('');
  const [patAlertSeverity, setPatAlertSeverity] = useState('info');

  const loadPatients = useCallback(async () => {
    setErr('');
    try {
      const rows = await doctorListPatients(q);
      setPatients(Array.isArray(rows) ? rows : []);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not load patients');
    }
  }, [q]);

  const loadAlerts = useCallback(async () => {
    try {
      const rows = await doctorEmergencyList(true);
      setAlerts(Array.isArray(rows) ? rows : []);
    } catch {
      setAlerts([]);
    }
  }, []);

  useEffect(() => {
    loadPatients();
  }, [loadPatients]);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  const loadPatientDetail = async (id) => {
    setErr('');
    setSelectedId(id);
    try {
      const [s, p, a, r, rep, d] = await Promise.all([
        doctorPatientSummary(id),
        doctorListPrescriptions(id),
        doctorListAppointments(id),
        doctorListReminders(id),
        doctorListReports(id),
        doctorListDoseLogs(id),
      ]);
      setSummary(s);
      setRx(Array.isArray(p) ? p : []);
      setAppts(Array.isArray(a) ? a : []);
      setRems(Array.isArray(r) ? r : []);
      setReports(Array.isArray(rep) ? rep : []);
      setDoses(Array.isArray(d) ? d : []);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not load patient');
    }
  };

  const addRx = async (e) => {
    e.preventDefault();
    if (!selectedId || !medName.trim()) return;
    setErr('');
    try {
      await doctorCreatePrescription(selectedId, {
        medication_name: medName.trim(),
        dosage_notes: medNotes.trim(),
      });
      setMedName('');
      setMedNotes('');
      await loadPatientDetail(selectedId);
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Save failed');
    }
  };

  const addRem = async (e) => {
    e.preventDefault();
    if (!selectedId || !remTitle.trim()) return;
    setErr('');
    try {
      await doctorCreateReminder(selectedId, { title: remTitle.trim(), cadence: remCadence.trim(), active: true });
      setRemTitle('');
      await loadPatientDetail(selectedId);
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Save failed');
    }
  };

  const addAppt = async (e) => {
    e.preventDefault();
    if (!selectedId || !docApptWhen) return;
    setErr('');
    try {
      await doctorCreateAppointment(selectedId, {
        starts_at: new Date(docApptWhen).toISOString(),
        purpose: docApptPurpose.trim(),
        doctor_user_id: null,
      });
      setDocApptWhen('');
      setDocApptPurpose('');
      await loadPatientDetail(selectedId);
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Save failed');
    }
  };

  const onUploadReport = async (ev) => {
    const file = ev.target.files?.[0];
    ev.target.value = '';
    if (!file || !selectedId) return;
    setErr('');
    try {
      await doctorUploadReport(selectedId, file, file.name);
      await loadPatientDetail(selectedId);
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Upload failed');
    }
  };

  const ack = async (id) => {
    setErr('');
    try {
      await doctorAckEmergency(id);
      await loadAlerts();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Ack failed');
    }
  };

  const downloadReport = async (reportId, fileName) => {
    setErr('');
    try {
      const blob = await doctorDownloadReportFile(reportId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName || `report-${reportId}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Download failed');
    }
  };

  const sendPatAlert = async (e) => {
    e.preventDefault();
    if (!selectedId || !patAlertTitle.trim()) return;
    setErr('');
    try {
      await doctorSendPatientAlert(selectedId, {
        title: patAlertTitle.trim(),
        body: patAlertBody.trim(),
        severity: patAlertSeverity,
      });
      setPatAlertTitle('');
      setPatAlertBody('');
      setPatAlertSeverity('info');
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Alert failed');
    }
  };

  const patientBlock = summary?.patient;
  const counts = summary?.counts;

  return (
    <div className="dashboard-layout">
      <Navbar />
      <main className="main">
        <div className="dashboard-main-inner">
          <div className="topbar">
            <div>
              <h1>Doctor workspace</h1>
              <p>Search patients, review adherence logs, manage prescriptions, reminders, appointments, and reports.</p>
            </div>
          </div>

          {err ? (
            <div className="dashboard-banner dashboard-banner--danger" role="alert">
              <strong>Error</strong>
              <p>{err}</p>
            </div>
          ) : null}

          <section className="patient-panel" style={{ marginBottom: 22 }}>
            <h2>Emergency alerts (open)</h2>
            {alerts.length === 0 ? (
              <p className="patient-panel__lead">No open SOS alerts.</p>
            ) : (
              <ul className="insights-list" style={{ listStyle: 'none', padding: 0 }}>
                {alerts.map((a) => (
                  <li key={a.id} className="insights-card insights-card--warn">
                    <h3>
                      {a.patient_name} ({a.patient_email})
                    </h3>
                    <p>{a.message}</p>
                    <p className="patient-panel__lead">{String(a.created_at)}</p>
                    <Button type="button" variant="primary" onClick={() => ack(a.id)}>
                      Acknowledge
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="patient-panel" style={{ marginBottom: 22 }}>
            <h2>Find patients</h2>
            <form
              className="register-form"
              style={{ marginTop: 12 }}
              onSubmit={(e) => {
                e.preventDefault();
                loadPatients();
              }}
            >
              <input
                placeholder="Search name or email"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
              <Button type="submit" variant="dark">
                Search
              </Button>
            </form>
            <div style={{ marginTop: 16, overflowX: 'auto' }}>
              <table className="portal-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Name</th>
                    <th>Email</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {patients.map((p) => (
                    <tr key={p.id}>
                      <td>{p.id}</td>
                      <td>{p.full_name}</td>
                      <td>{p.email}</td>
                      <td>
                        <Button type="button" variant="primary" onClick={() => loadPatientDetail(p.id)}>
                          Open
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {selectedId ? (
            <>
              <section className="patient-panel" style={{ marginBottom: 22 }}>
                <h2>Patient history — #{selectedId}</h2>
                {patientBlock ? (
                  <div className="info-grid" style={{ marginTop: 12 }}>
                    <div className="info-grid__field">
                      <span>Name</span>
                      <p>{patientBlock.full_name}</p>
                    </div>
                    <div className="info-grid__field">
                      <span>Email</span>
                      <p>{patientBlock.email}</p>
                    </div>
                    <div className="info-grid__field">
                      <span>Phone</span>
                      <p>{patientBlock.phone}</p>
                    </div>
                    {counts ? (
                      <div className="info-grid__field">
                        <span>Record counts</span>
                        <p className="patient-panel__lead">
                          Rx {counts.prescriptions} · Appts {counts.appointments} · Reports {counts.reports} ·
                          Reminders {counts.reminders} · Open SOS {counts.open_emergency_alerts}
                        </p>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <pre style={{ whiteSpace: 'pre-wrap', fontSize: 13 }}>{JSON.stringify(summary, null, 2)}</pre>
                )}
              </section>

              <section className="patient-panel" style={{ marginBottom: 22 }}>
                <h2>Send alert to patient</h2>
                <p className="patient-panel__lead">
                  Delivers an in-app message to this patient&apos;s <strong>Alerts</strong> page (not a loud device
                  alarm).
                </p>
                <form className="register-form" onSubmit={sendPatAlert}>
                  <input
                    placeholder="Title"
                    value={patAlertTitle}
                    onChange={(e) => setPatAlertTitle(e.target.value)}
                    required
                  />
                  <textarea
                    placeholder="Message"
                    value={patAlertBody}
                    onChange={(e) => setPatAlertBody(e.target.value)}
                    rows={3}
                    style={{ padding: 10, borderRadius: 10, fontFamily: 'inherit' }}
                  />
                  <select
                    aria-label="Severity"
                    value={patAlertSeverity}
                    onChange={(e) => setPatAlertSeverity(e.target.value)}
                  >
                    <option value="info">info</option>
                    <option value="warn">warn</option>
                    <option value="critical">critical</option>
                  </select>
                  <Button type="submit" variant="dark">
                    Send alert
                  </Button>
                </form>
              </section>

              <section className="patient-panel" style={{ marginBottom: 22 }}>
                <h2>Add prescription</h2>
                <form className="register-form" onSubmit={addRx}>
                  <input placeholder="Medication name" value={medName} onChange={(e) => setMedName(e.target.value)} />
                  <textarea
                    placeholder="Dosage / instructions"
                    value={medNotes}
                    onChange={(e) => setMedNotes(e.target.value)}
                    rows={3}
                    style={{ padding: 10, borderRadius: 10, fontFamily: 'inherit' }}
                  />
                  <Button type="submit" variant="dark">
                    Save prescription
                  </Button>
                </form>
                <h3 style={{ marginTop: 18 }}>Current prescriptions</h3>
                <ul className="insights-list" style={{ listStyle: 'none', padding: 0 }}>
                  {rx.map((r) => (
                    <li key={r.id} className="insights-card insights-card--info">
                      <strong>{r.medication_name}</strong>
                      <p>{r.dosage_notes}</p>
                      <DoctorRxEditor rx={r} onDone={() => loadPatientDetail(selectedId)} setErr={setErr} />
                    </li>
                  ))}
                </ul>
              </section>

              <section className="patient-panel" style={{ marginBottom: 22 }}>
                <h2>Medicine reminders</h2>
                <form className="register-form" onSubmit={addRem}>
                  <input placeholder="Reminder title" value={remTitle} onChange={(e) => setRemTitle(e.target.value)} />
                  <input placeholder="Cadence" value={remCadence} onChange={(e) => setRemCadence(e.target.value)} />
                  <Button type="submit" variant="dark">
                    Add reminder
                  </Button>
                </form>
                <ul className="insights-list" style={{ listStyle: 'none', padding: 0, marginTop: 12 }}>
                  {rems.map((r) => (
                    <li key={r.id} className="insights-card">
                      <strong>{r.title}</strong>
                      <p>{r.cadence}</p>
                      <p className="patient-panel__lead">Active: {r.active ? 'yes' : 'no'}</p>
                      <DoctorReminderEditor row={r} onDone={() => loadPatientDetail(selectedId)} setErr={setErr} />
                    </li>
                  ))}
                </ul>
              </section>

              <section className="patient-panel" style={{ marginBottom: 22 }}>
                <h2>Appointments</h2>
                <form className="register-form" onSubmit={addAppt}>
                  <input
                    type="datetime-local"
                    value={docApptWhen}
                    onChange={(e) => setDocApptWhen(e.target.value)}
                    required
                  />
                  <input placeholder="Purpose" value={docApptPurpose} onChange={(e) => setDocApptPurpose(e.target.value)} />
                  <Button type="submit" variant="dark">
                    Add appointment
                  </Button>
                </form>
                <ul className="insights-list" style={{ listStyle: 'none', padding: 0, marginTop: 12 }}>
                  {appts.map((a) => (
                    <li key={a.id} className="insights-card">
                      <strong>{a.status}</strong> — {a.purpose}
                      <p className="patient-panel__lead">{String(a.starts_at)}</p>
                      <DoctorAppointmentEditor row={a} onDone={() => loadPatientDetail(selectedId)} setErr={setErr} />
                    </li>
                  ))}
                </ul>
              </section>

              <section className="patient-panel" style={{ marginBottom: 22 }}>
                <h2>Reports</h2>
                <label className="register-form__label">
                  Upload report file
                  <input type="file" style={{ marginTop: 8 }} onChange={onUploadReport} />
                </label>
                <ul className="insights-list" style={{ listStyle: 'none', padding: 0, marginTop: 12 }}>
                  {reports.map((r) => (
                    <li key={r.id} className="insights-card">
                      {r.title} — {r.file_name}
                      <div style={{ marginTop: 8 }}>
                        <Button type="button" variant="primary" onClick={() => downloadReport(r.id, r.file_name)}>
                          Download
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="patient-panel" style={{ marginBottom: 40 }}>
                <h2>Adherence dose logs (patient portal)</h2>
                <ul className="insights-list" style={{ listStyle: 'none', padding: 0 }}>
                  {doses.map((d) => (
                    <li key={d.id} className="insights-card">
                      {d.date_key} {d.task_key} — {d.taken ? 'taken' : 'not taken'} @ {String(d.logged_at)}
                    </li>
                  ))}
                </ul>
              </section>
            </>
          ) : null}
        </div>
      </main>
      <style>{`
        .portal-table { width: 100%; border-collapse: collapse; font-size: 14px; }
        .portal-table th, .portal-table td { border: 1px solid var(--color-border); padding: 8px 10px; text-align: left; }
        .portal-table th { background: var(--color-bg-muted); color: var(--color-header); }
      `}</style>
    </div>
  );
}
