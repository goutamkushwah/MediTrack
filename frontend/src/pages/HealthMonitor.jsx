import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import Navbar from '../components/Navbar.jsx';
import RiskBadge from '../health/RiskBadge.jsx';
import HealthMetricChart from '../health/HealthMetricChart.jsx';
import TrendVerdictBanner from '../health/TrendVerdictBanner.jsx';
import {
  createEmergencyContact,
  deleteEmergencyContact,
  fetchEmergencyContacts,
  fetchHealthAlerts,
  fetchHealthDashboard,
  fetchHealthReport,
  fetchHealthReports,
  notifyHealthCareTeam,
  processHealthReport,
  reportFileUrl,
  uploadHealthReports,
} from '../api/healthMonitorApi.js';
import { getAccessToken } from '../auth/session.js';
import '../styles/health.css';

const EMPTY_TREND = {
  verdict: 'unknown',
  headline: 'Upload blood test reports to compare improvement or worsening over time.',
  detail: 'Go to the Upload tab and add PDF or image lab reports.',
  improved_count: 0,
  worsened_count: 0,
  stable_count: 0,
};

const TABS = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'upload', label: 'Upload' },
  { id: 'history', label: 'History' },
  { id: 'analytics', label: 'Analytics' },
  { id: 'summary', label: 'AI Summary' },
  { id: 'contacts', label: 'Contacts' },
  { id: 'medicine', label: 'Medicine' },
  { id: 'alerts', label: 'Alerts' },
];

function formatDate(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export default function HealthMonitor() {
  const [tab, setTab] = useState('dashboard');
  const [dashboard, setDashboard] = useState(null);
  const [reports, setReports] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [selectedReport, setSelectedReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [uploadFiles, setUploadFiles] = useState([]);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadType, setUploadType] = useState('blood_test');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  const [notifyCareTeam, setNotifyCareTeam] = useState(true);
  const [lastUploadResult, setLastUploadResult] = useState(null);
  const [notifyBusy, setNotifyBusy] = useState(false);
  const [contactForm, setContactForm] = useState({
    name: '',
    relationship: '',
    phone: '',
    email: '',
    notify_sms: true,
    notify_email: true,
    notify_whatsapp: false,
  });
  const fileInputRef = useRef(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [dash, reps, al] = await Promise.all([
        fetchHealthDashboard(),
        fetchHealthReports(),
        fetchHealthAlerts(),
      ]);
      setDashboard(dash);
      setReports(reps);
      setAlerts(al);
      const ct = await fetchEmergencyContacts();
      setContacts(ct);
    } catch (e) {
      setError(e.message || 'Failed to load health data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const metricKeys = useMemo(
    () => Object.keys(dashboard?.trend_series || {}).slice(0, 5),
    [dashboard],
  );

  const displayTrend = dashboard?.latest_trend || EMPTY_TREND;

  const onFiles = (list) => {
    const arr = Array.from(list || []).filter(Boolean);
    setUploadFiles((prev) => [...prev, ...arr].slice(0, 10));
  };

  const handleUpload = async () => {
    if (!uploadFiles.length) return;
    setUploading(true);
    setUploadProgress(15);
    try {
      setUploadProgress(45);
      const raw = await uploadHealthReports({
        files: uploadFiles,
        title: uploadTitle,
        reportType: uploadType,
        autoProcess: true,
        notifyCareTeam,
      });
      const result = Array.isArray(raw)
        ? { reports: raw, latest_process: null }
        : raw;
      setLastUploadResult(result);
      setUploadProgress(100);
      setUploadFiles([]);
      setUploadTitle('');
      await loadAll();
      if (result?.latest_process?.report_id) {
        await openReport(result.latest_process.report_id);
      } else if (result?.reports?.length) {
        const last = result.reports[result.reports.length - 1];
        if (last?.id) await openReport(last.id);
      } else {
        setTab('dashboard');
      }
    } catch (e) {
      setError(e.message || 'Upload failed');
    } finally {
      setUploading(false);
      setTimeout(() => setUploadProgress(0), 600);
    }
  };

  const openReport = async (id) => {
    try {
      const detail = await fetchHealthReport(id);
      setSelectedReport(detail);
      setTab('summary');
    } catch (e) {
      setError(e.message);
    }
  };

  const reprocess = async (id) => {
    try {
      const res = await processHealthReport(id, { notifyCareTeam });
      setLastUploadResult({ latest_process: res });
      await loadAll();
      if (selectedReport?.id === id) await openReport(id);
    } catch (e) {
      setError(e.message);
    }
  };

  const sendToCareTeam = async (reportId) => {
    if (!reportId) return;
    setNotifyBusy(true);
    try {
      const res = await notifyHealthCareTeam(reportId);
      setLastUploadResult({ latest_process: res });
      await loadAll();
    } catch (e) {
      setError(e.message);
    } finally {
      setNotifyBusy(false);
    }
  };

  const formatNotifyList = (channels) => {
    if (!channels?.length) return 'In-app alert sent to your doctor(s). Add family contacts to also reach them by SMS/email.';
    return `Notified: ${channels.join(', ')}`;
  };

  const saveContact = async (e) => {
    e.preventDefault();
    try {
      await createEmergencyContact(contactForm);
      setContactForm({
        name: '',
        relationship: '',
        phone: '',
        email: '',
        notify_sms: true,
        notify_email: true,
        notify_whatsapp: false,
      });
      setContacts(await fetchEmergencyContacts());
    } catch (err) {
      setError(err.message);
    }
  };

  const removeContact = async (id) => {
    try {
      await deleteEmergencyContact(id);
      setContacts(await fetchEmergencyContacts());
    } catch (err) {
      setError(err.message);
    }
  };

  const speakSummary = () => {
    const text =
      selectedReport?.analysis?.ai_summary ||
      dashboard?.latest_summary ||
      'No health summary available yet.';
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      const u = new SpeechSynthesisUtterance(text);
      window.speechSynthesis.speak(u);
    }
  };

  const token = getAccessToken();
  const authFileUrl = (id) => {
    const base = reportFileUrl(id);
    return token ? `${base}?t=${encodeURIComponent(token)}` : base;
  };

  return (
    <motion.div className="health-page" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <Navbar />
      <motion.div className="health-shell" layout>
        <div className="health-hero health-glass">
          <motion.div initial={{ x: -12, opacity: 0 }} animate={{ x: 0, opacity: 1 }}>
            <p className="text-sm uppercase tracking-wide opacity-70">Health Progress Monitoring</p>
            <h1 className="text-2xl font-bold mt-1">AI Lab Insights</h1>
            <p className="text-sm mt-2 max-w-xl opacity-80">
              Upload multiple blood tests over time. mediTrack compares each report, shows whether you are
              improving or worsening, and can message your doctor and family automatically.
            </p>
            <Link to="/my-care" className="text-sm text-sky-700 underline mt-2 inline-block">
              ← Back to My Care
            </Link>
          </motion.div>
          <motion.div
            className="health-score-ring"
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
          >
            <span className="text-2xl">{Math.round(dashboard?.health_score?.score || 0)}</span>
            <span className="text-xs opacity-70">/ 100</span>
          </motion.div>
        </div>

        <div className="health-tabs">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`health-tab ${tab === t.id ? 'health-tab--active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {error && (
          <motion.div className="health-glass health-card mb-3 text-red-600 text-sm" role="alert">
            {error}
            <button type="button" className="ml-2 underline" onClick={() => setError('')}>
              Dismiss
            </button>
          </motion.div>
        )}

        {loading && tab === 'dashboard' ? (
          <p className="text-sm opacity-70">Loading health data…</p>
        ) : null}

        <AnimatePresence mode="wait">
          {tab === 'dashboard' && (
            <motion.div
              key="dash"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="health-grid"
            >
              <div className="health-glass health-card" style={{ gridColumn: '1 / -1' }}>
                <h2 className="font-semibold mb-2">Lab trend vs previous report</h2>
                <TrendVerdictBanner trend={displayTrend} />
                <p className="text-xs opacity-70 mt-2">
                  {dashboard?.emergency_contact_count > 0
                    ? `${dashboard.emergency_contact_count} family contact(s) can receive SMS/email when you upload reports.`
                    : 'Add family contacts under the Contacts tab so doctor & family get improvement/worsening messages.'}
                </p>
              </div>
              <div className="health-glass health-card">
                <div className="flex justify-between items-start">
                  <h2 className="font-semibold">Health Score</h2>
                  <RiskBadge level={dashboard?.risk_level} />
                </div>
                <p className="text-3xl font-bold mt-2">{dashboard?.health_score?.score ?? '—'}/100</p>
                <p className="text-sm mt-1 opacity-75">
                  Weekly change: {dashboard?.health_score?.weekly_delta > 0 ? '+' : ''}
                  {dashboard?.health_score?.weekly_delta ?? 0} · Risk index:{' '}
                  {dashboard?.health_score?.risk_percent ?? 0}%
                </p>
                {dashboard?.adherence_hint && (
                  <p className="text-xs mt-2 text-sky-800">{dashboard.adherence_hint}</p>
                )}
              </div>
              <motion.div className="health-glass health-card" whileHover={{ y: -2 }}>
                <h2 className="font-semibold">AI Summary</h2>
                <p className="text-sm mt-2 leading-relaxed">{dashboard?.latest_summary}</p>
                <button type="button" className="health-voice-btn text-sm text-sky-700" onClick={speakSummary}>
                  🔊 Voice readout
                </button>
              </motion.div>
              <motion.div className="health-glass health-card">
                <h2 className="font-semibold">Reports & Alerts</h2>
                <p className="text-sm mt-2">{dashboard?.report_count ?? 0} reports uploaded</p>
                <p className="text-sm text-red-600">{dashboard?.critical_alerts_count ?? 0} critical alerts</p>
              </motion.div>
              <div className="health-glass health-card" style={{ gridColumn: '1 / -1' }}>
                <h2 className="font-semibold mb-2">Recent reports</h2>
                <ul className="health-upload-list">
                  {(dashboard?.recent_reports || []).map((r) => (
                    <li key={r.id}>
                      <button type="button" className="text-left underline" onClick={() => openReport(r.id)}>
                        {r.title || r.file_name}
                      </button>
                      <span className="flex items-center gap-2">
                        <RiskBadge level={r.risk_level || 'green'} />
                        <span className="text-xs opacity-60">{formatDate(r.created_at)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </motion.div>
          )}

          {tab === 'upload' && (
            <motion.div key="up" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="health-glass health-card">
              <h2 className="font-semibold mb-3">Upload medical reports</h2>
              <motion.div
                className={`health-dropzone ${dragActive ? 'health-dropzone--active' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  onFiles(e.dataTransfer.files);
                }}
                onClick={() => fileInputRef.current?.click()}
                whileHover={{ scale: 1.01 }}
              >
                <p>Drag & drop PDFs or images · or click to browse</p>
                <p className="text-xs opacity-60 mt-1">Blood tests, lab reports, prescriptions (max 12MB each)</p>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".pdf,image/*"
                  className="hidden"
                  capture="environment"
                  onChange={(e) => onFiles(e.target.files)}
                />
              </motion.div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <label className="text-sm">
                  Title (optional)
                  <input
                    className="w-full mt-1 px-3 py-2 rounded-lg border"
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                  />
                </label>
                <label className="text-sm">
                  Report type
                  <select
                    className="w-full mt-1 px-3 py-2 rounded-lg border"
                    value={uploadType}
                    onChange={(e) => setUploadType(e.target.value)}
                  >
                    <option value="blood_test">Blood test</option>
                    <option value="lab">Lab report</option>
                    <option value="prescription">Prescription</option>
                    <option value="imaging">Imaging / other</option>
                  </select>
                </label>
              </div>
              {uploadFiles.length > 0 && (
                <ul className="health-upload-list">
                  {uploadFiles.map((f, i) => (
                    <li key={`${f.name}-${i}`}>
                      {f.name} ({Math.round(f.size / 1024)} KB)
                      <button type="button" className="text-xs text-red-600" onClick={() => setUploadFiles((p) => p.filter((_, j) => j !== i))}>
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <label className="flex items-start gap-2 text-sm mt-4">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={notifyCareTeam}
                  onChange={(e) => setNotifyCareTeam(e.target.checked)}
                />
                <span>
                  After analysis, notify my <strong>doctor</strong> and <strong>family contacts</strong>{' '}
                  with improvement / worsening summary (in-app + SMS/email when configured).
                </span>
              </label>
              {uploadProgress > 0 && (
                <motion.div className="health-progress" layout>
                  <motion.div className="health-progress__bar" style={{ width: `${uploadProgress}%` }} />
                </motion.div>
              )}
              {lastUploadResult?.latest_process?.trend ? (
                <div className="mt-4">
                  <TrendVerdictBanner trend={lastUploadResult.latest_process.trend} />
                  <p className="health-notify-result">
                    {formatNotifyList(lastUploadResult.latest_process.care_team_notified)}
                  </p>
                </div>
              ) : null}
              <motion.button
                type="button"
                className="mt-4 px-4 py-2 rounded-lg bg-sky-700 text-white disabled:opacity-50"
                disabled={uploading || !uploadFiles.length}
                onClick={handleUpload}
                whileTap={{ scale: 0.98 }}
              >
                {uploading ? 'Processing OCR & AI…' : 'Upload & analyze'}
              </motion.button>
            </motion.div>
          )}

          {tab === 'history' && (
            <motion.div key="hist" className="health-glass health-card health-timeline">
              <h2 className="font-semibold mb-3">Report timeline</h2>
              {reports.map((r) => (
                <div key={r.id} className="health-timeline-item">
                  <button type="button" className="font-medium underline" onClick={() => openReport(r.id)}>
                    {r.title || r.file_name}
                  </button>
                  <p className="text-xs opacity-70">{formatDate(r.created_at)} · {r.ocr_status}</p>
                  <div className="flex gap-2 mt-1 items-center">
                    <RiskBadge level={r.risk_level} />
                    {r.health_score != null && <span className="text-xs">Score {r.health_score}</span>}
                    <a className="text-xs text-sky-700" href={authFileUrl(r.id)} target="_blank" rel="noreferrer">
                      Preview
                    </a>
                    <button type="button" className="text-xs" onClick={() => reprocess(r.id)}>
                      Re-analyze
                    </button>
                  </div>
                </div>
              ))}
              {!reports.length && <p className="text-sm opacity-70">No reports yet.</p>}
            </motion.div>
          )}

          {tab === 'analytics' && (
            <motion.div key="ana" className="health-glass health-card">
              <h2 className="font-semibold mb-2">Health trends</h2>
              <HealthMetricChart series={dashboard?.trend_series || {}} metricKeys={metricKeys} />
            </motion.div>
          )}

          {tab === 'summary' && (
            <motion.div key="sum" className="health-grid">
              <motion.div className="health-glass health-card" style={{ gridColumn: '1 / -1' }}>
                <h2 className="font-semibold">AI health summary</h2>
                {selectedReport ? (
                  <>
                    {selectedReport.analysis?.trend ? (
                      <TrendVerdictBanner trend={selectedReport.analysis.trend} />
                    ) : null}
                    <p className="text-sm mt-2 leading-relaxed">{selectedReport.analysis?.ai_summary}</p>
                    <div className="flex flex-wrap gap-2 items-center mt-2">
                      <RiskBadge level={selectedReport.analysis?.risk_level} />
                      <button
                        type="button"
                        className="text-xs px-3 py-1.5 rounded-lg bg-sky-700 text-white disabled:opacity-50"
                        disabled={notifyBusy || !selectedReport.analysis}
                        onClick={() => sendToCareTeam(selectedReport.id)}
                      >
                        {notifyBusy ? 'Sending…' : 'Send summary to doctor & family'}
                      </button>
                    </div>
                    <h3 className="font-medium mt-4 text-sm">Comparisons</h3>
                    <ul className="mt-2 space-y-2 text-sm">
                      {(selectedReport.analysis?.comparisons || []).map((c) => (
                        <li key={c.key} className="flex justify-between gap-2 border-b pb-1">
                          <span>{c.label}</span>
                          <span>
                            {c.previous ?? '—'} → {c.current ?? '—'}{' '}
                            <span className={c.status === 'improved' ? 'text-green-700' : c.status === 'worse' ? 'text-red-600' : ''}>
                              {c.status}
                              {c.change_percent != null ? ` (${c.change_percent}%)` : ''}
                            </span>
                          </span>
                        </li>
                      ))}
                    </ul>
                    <h3 className="font-medium mt-4 text-sm">Recommendations</h3>
                    <ul className="list-disc ml-5 text-sm">
                      {(selectedReport.analysis?.recommendations || []).map((rec, i) => (
                        <li key={i}>{rec}</li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <>
                    <TrendVerdictBanner trend={displayTrend} />
                    <p className="text-sm mt-2">{dashboard?.latest_summary}</p>
                  </>
                )}
              </motion.div>
            </motion.div>
          )}

          {tab === 'contacts' && (
            <motion.div key="ct" className="health-grid">
              <form className="health-glass health-card" onSubmit={saveContact}>
                <h2 className="font-semibold mb-3">Family & emergency contacts</h2>
                <p className="text-xs opacity-75 mb-3">
                  These people receive lab trend messages (improvement or worsening) when you upload reports.
                </p>
                <motion.div className="grid gap-2 sm:grid-cols-2" layout>
                  <input required placeholder="Name" className="px-3 py-2 border rounded-lg" value={contactForm.name} onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })} />
                  <input placeholder="Relationship" className="px-3 py-2 border rounded-lg" value={contactForm.relationship} onChange={(e) => setContactForm({ ...contactForm, relationship: e.target.value })} />
                  <input placeholder="Phone" className="px-3 py-2 border rounded-lg" value={contactForm.phone} onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })} />
                  <input placeholder="Email" type="email" className="px-3 py-2 border rounded-lg" value={contactForm.email} onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })} />
                </motion.div>
                <label className="flex items-center gap-2 text-sm mt-2">
                  <input type="checkbox" checked={contactForm.notify_sms} onChange={(e) => setContactForm({ ...contactForm, notify_sms: e.target.checked })} />
                  SMS alerts (Twilio)
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={contactForm.notify_email} onChange={(e) => setContactForm({ ...contactForm, notify_email: e.target.checked })} />
                  Email (EmailJS)
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={contactForm.notify_whatsapp} onChange={(e) => setContactForm({ ...contactForm, notify_whatsapp: e.target.checked })} />
                  WhatsApp (when configured)
                </label>
                <button type="submit" className="mt-3 px-4 py-2 bg-sky-700 text-white rounded-lg text-sm">
                  Add contact
                </button>
              </form>
              <div className="health-glass health-card">
                <h3 className="font-medium text-sm mb-2">Saved contacts</h3>
                {contacts.map((c) => (
                  <div key={c.id} className="flex justify-between py-2 border-b text-sm">
                    <span>
                      {c.name} ({c.relationship}) — {c.phone}
                    </span>
                    <button type="button" className="text-red-600 text-xs" onClick={() => removeContact(c.id)}>
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {tab === 'medicine' && (
            <motion.div key="med" className="health-glass health-card">
              <h2 className="font-semibold">Medicine effectiveness</h2>
              <p className="text-sm mt-2 leading-relaxed">
                {selectedReport?.analysis?.medicine_effectiveness?.statement ||
                  'Upload and analyze a new report to correlate lab trends with your medication adherence from My Care dose logs.'}
              </p>
              {selectedReport?.analysis?.medicine_effectiveness && (
                <ul className="text-sm mt-3 space-y-1 opacity-80">
                  <li>Improved markers: {selectedReport.analysis.medicine_effectiveness.improved_count}</li>
                  <li>Worsened markers: {selectedReport.analysis.medicine_effectiveness.worsened_count}</li>
                  <li>
                    Adherence:{' '}
                    {selectedReport.analysis.medicine_effectiveness.adherence_percent != null
                      ? `${selectedReport.analysis.medicine_effectiveness.adherence_percent}%`
                      : '—'}
                  </li>
                </ul>
              )}
              <Link to="/routine" className="text-sm text-sky-700 underline mt-3 inline-block">
                Open Routine & reminders →
              </Link>
            </motion.div>
          )}

          {tab === 'alerts' && (
            <motion.div key="al" className="health-glass health-card">
              <h2 className="font-semibold mb-3">Emergency alert log</h2>
              {alerts.map((a) => (
                <div key={a.id} className="py-3 border-b text-sm">
                  <RiskBadge level={a.severity === 'critical' ? 'red' : 'yellow'} />
                  <p className="mt-1">{a.message}</p>
                  <p className="text-xs opacity-60">{formatDate(a.created_at)}</p>
                </div>
              ))}
              {!alerts.length && (
                <p className="text-sm opacity-70">
                  No alerts yet. Upload a second blood test to compare trends and notify your care team.
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}
