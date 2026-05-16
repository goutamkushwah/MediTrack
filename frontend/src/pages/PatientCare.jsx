import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar.jsx';
import Button from '../components/Button.jsx';
import { authFetch } from '../api/authFetch.js';
import {
  patientBookAppointment,
  patientListAppointments,
  patientListDoctors,
  patientListDoseLogs,
  patientListPrescriptions,
  patientListReminders,
  patientListReports,
  patientLogDose,
  patientSos,
  patientUploadReport,
} from '../api/patientPortalApi.js';
import { dateKeyLocal } from '../adherence/timeUtils.js';
import '../styles/dashboard.css';
import '../components/RegisterForm.css';

async function downloadBlob(path, filename) {
  const res = await authFetch(path);
  if (!res.ok) throw new Error('Download failed');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function PatientCare() {
  const [err, setErr] = useState('');
  const [rx, setRx] = useState([]);
  const [rems, setRems] = useState([]);
  const [appts, setAppts] = useState([]);
  const [reports, setReports] = useState([]);
  const [doses, setDoses] = useState([]);
  const [apptWhen, setApptWhen] = useState('');
  const [apptPurpose, setApptPurpose] = useState('');
  const [apptDoctorId, setApptDoctorId] = useState('');
  const [doctors, setDoctors] = useState([]);
  const [doseTask, setDoseTask] = useState('Diabetes-0');
  const [doseTaken, setDoseTaken] = useState(true);

  const refresh = useCallback(async () => {
    setErr('');
    try {
      const [p, r, a, rep, d, doc] = await Promise.all([
        patientListPrescriptions(),
        patientListReminders(),
        patientListAppointments(),
        patientListReports(),
        patientListDoseLogs(),
        patientListDoctors(),
      ]);
      setRx(Array.isArray(p) ? p : []);
      setRems(Array.isArray(r) ? r : []);
      setAppts(Array.isArray(a) ? a : []);
      setReports(Array.isArray(rep) ? rep : []);
      setDoses(Array.isArray(d) ? d : []);
      setDoctors(Array.isArray(doc) ? doc : []);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not load data');
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const book = async (e) => {
    e.preventDefault();
    if (!apptWhen) return;
    setErr('');
    try {
      const iso = new Date(apptWhen).toISOString();
      await patientBookAppointment({
        starts_at: iso,
        purpose: apptPurpose.trim(),
        doctor_user_id: apptDoctorId.trim() ? Number.parseInt(apptDoctorId, 10) : null,
      });
      setApptPurpose('');
      setApptDoctorId('');
      await refresh();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Booking failed');
    }
  };

  const logDose = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      await patientLogDose({ date_key: dateKeyLocal(), task_key: doseTask.trim(), taken: doseTaken });
      await refresh();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Log failed');
    }
  };

  const sos = async () => {
    setErr('');
    try {
      await patientSos('Emergency SOS — patient requested help');
      await refresh();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'SOS failed');
    }
  };

  const onUpload = async (ev) => {
    const file = ev.target.files?.[0];
    ev.target.value = '';
    if (!file) return;
    setErr('');
    try {
      await patientUploadReport(file, file.name);
      await refresh();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Upload failed');
    }
  };

  const activeReminderCount = rems.filter((x) => x.active !== false).length;

  return (
    <div className="dashboard-layout">
      <Navbar />
      <main className="main">
        <div className="dashboard-main-inner">
          <div className="topbar">
            <div>
              <h1>My care portal</h1>
              <p>Prescriptions, reminders, appointments, reports, dose logging, and emergency SOS.</p>
              <Link to="/health" className="text-sm text-sky-700 underline mt-2 inline-block">
                Open AI Health Progress Monitoring →
              </Link>
            </div>
          </div>

          {err ? (
            <div className="dashboard-banner dashboard-banner--danger" role="alert">
              <strong>Error</strong>
              <p>{err}</p>
            </div>
          ) : null}

          {activeReminderCount > 0 ? (
            <div className="dashboard-banner dashboard-banner--info" role="status">
              <strong>Active reminders</strong>
              <p>
                Your care team has {activeReminderCount} active reminder
                {activeReminderCount === 1 ? '' : 's'} — see the list below. This page does not trigger loud device
                alarms or system notification pop-ups; check in here when you plan your doses.
              </p>
            </div>
          ) : null}

          <section className="patient-panel" style={{ marginBottom: 22 }}>
            <h2>Emergency SOS</h2>
            <p className="patient-panel__lead">
              Notifies every doctor account in the system and records an entry on your{' '}
              <strong>Alerts</strong> page. Open alerts also appear in the doctor workspace until acknowledged.
            </p>
            <Button type="button" variant="primary" onClick={sos}>
              Send SOS
            </Button>
          </section>

          <section className="patient-panel" style={{ marginBottom: 22 }}>
            <h2>Prescriptions</h2>
            <ul className="insights-list" style={{ listStyle: 'none', padding: 0 }}>
              {rx.map((r) => (
                <li key={r.id} className="insights-card insights-card--info">
                  <strong>{r.medication_name}</strong>
                  <p>{r.dosage_notes}</p>
                  <Button
                    type="button"
                    variant="dark"
                    onClick={() =>
                      downloadBlob(`/api/v1/patient/prescriptions/${r.id}/download`, `prescription-${r.id}.txt`)
                    }
                  >
                    Download
                  </Button>
                </li>
              ))}
            </ul>
          </section>

          <section className="patient-panel" style={{ marginBottom: 22 }}>
            <h2>Reminders from your care team</h2>
            <ul className="insights-list" style={{ listStyle: 'none', padding: 0 }}>
              {rems.map((r) => (
                <li key={r.id} className="insights-card">
                  <strong>{r.title}</strong>
                  <p>{r.cadence}</p>
                </li>
              ))}
            </ul>
          </section>

          <section className="patient-panel" style={{ marginBottom: 22 }}>
            <h2>Book appointment</h2>
            <form className="register-form" onSubmit={book}>
              <input type="datetime-local" value={apptWhen} onChange={(e) => setApptWhen(e.target.value)} required />
              <input placeholder="Purpose" value={apptPurpose} onChange={(e) => setApptPurpose(e.target.value)} />
              <label className="register-form__label" htmlFor="patient-appt-doctor">
                Doctor (optional)
              </label>
              <select
                id="patient-appt-doctor"
                value={apptDoctorId}
                onChange={(e) => setApptDoctorId(e.target.value)}
                aria-label="Doctor for appointment"
              >
                <option value="">Any available / TBD</option>
                {doctors.map((d) => (
                  <option key={d.id} value={String(d.id)}>
                    {d.full_name} (#{d.id})
                  </option>
                ))}
              </select>
              <Button type="submit" variant="dark">
                Request appointment
              </Button>
            </form>
            <h3 style={{ marginTop: 16 }}>Your appointments</h3>
            <ul className="insights-list" style={{ listStyle: 'none', padding: 0 }}>
              {appts.map((a) => (
                <li key={a.id} className="insights-card">
                  <strong>{a.status}</strong> — {a.purpose}
                  <p className="patient-panel__lead">{String(a.starts_at)}</p>
                </li>
              ))}
            </ul>
          </section>

          <section className="patient-panel" style={{ marginBottom: 22 }}>
            <h2>Upload report</h2>
            <input type="file" onChange={onUpload} />
            <ul className="insights-list" style={{ listStyle: 'none', padding: 0, marginTop: 12 }}>
              {reports.map((r) => (
                <li key={r.id} className="insights-card">
                  {r.title}
                  <div style={{ marginTop: 8 }}>
                    <Button
                      type="button"
                      variant="primary"
                      onClick={() =>
                        downloadBlob(`/api/v1/patient/reports/${r.id}/file`, r.file_name || `report-${r.id}`)
                      }
                    >
                      Download
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="patient-panel" style={{ marginBottom: 40 }}>
            <h2>Mark medicine taken / not taken</h2>
            <p className="patient-panel__lead">Uses today&apos;s date and a task key (e.g. Diabetes-0). Stored in your portal dose log.</p>
            <form className="register-form" onSubmit={logDose}>
              <input placeholder="Task key" value={doseTask} onChange={(e) => setDoseTask(e.target.value)} />
              <label className="register-form__label" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input type="checkbox" checked={doseTaken} onChange={(e) => setDoseTaken(e.target.checked)} />
                Taken
              </label>
              <Button type="submit" variant="dark">
                Save dose log
              </Button>
            </form>
            <h3 style={{ marginTop: 16 }}>Recent dose logs</h3>
            <ul className="insights-list" style={{ listStyle: 'none', padding: 0 }}>
              {doses.map((d) => (
                <li key={d.id} className="insights-card">
                  {d.date_key} {d.task_key} — {d.taken ? 'taken' : 'not taken'}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </main>
    </div>
  );
}
