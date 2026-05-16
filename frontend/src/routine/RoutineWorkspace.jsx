import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Navbar from '../components/Navbar.jsx';
import AccountSessionCard from '../components/AccountSessionCard.jsx';
import { diseaseLabels, routineData } from '../data/routineData.js';
import { useAdherence } from '../hooks/useAdherence.js';
import { useRoutineAlarms } from '../hooks/useRoutineAlarms.js';
import { isTaskCompletedForDay } from '../adherence/adherenceStore.js';
import {
  ROUTINE_WEEKDAY_LABELS,
  ROUTINE_WEEKDAY_ORDER,
  ROUTINE_WEEKDAY_TOGGLE_ORDER,
  dateKeyLocal,
  formatMinutesAsClock,
  formatRoutineWeekdaysSummary,
  normalizeRoutineWeekdays,
  hhmm24FromMinutes,
  parseHHmm24ToMinutes,
  parseRoutineTimeToMinutes,
} from '../adherence/timeUtils.js';
import RoutineAlarmTimePicker from './RoutineAlarmTimePicker.jsx';
import { isDemoMode } from '../demoMode.js';
import {
  cancelSpeech,
  installRoutineAlarmAudioPriming,
  requestNotificationPermission,
  showMedicineNotification,
} from '../adherence/alarmUtils.js';
import { ROUTINE_SUPPORT_DISCLAIMER } from './routineDisclaimer.js';
import { disposeRoutineFcmListeners, initRoutineFcm, isRoutineFcmConfigured } from './routineFcm.js';
import {
  createRoutineMedicine,
  deleteRoutineMedicine,
  fetchRoutineDayStatus,
  fetchRoutineMedicines,
  fetchRoutineProgress,
  postCaretakerMissed,
  postRoutineAlarmEvent,
  postRoutineSms,
  updateRoutineMedicine,
} from '../api/routineWorkspaceApi.js';
import RoutineAlarmFullscreen from './RoutineAlarmFullscreen.jsx';
import '../styles/routine.css';

function clockToHHmm24(ampm) {
  const mins = parseRoutineTimeToMinutes(ampm);
  return mins != null ? hhmm24FromMinutes(mins) : '09:00';
}

function minutesFromMidnight() {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}

export default function RoutineWorkspace() {
  const { state, completeTask, setProfile } = useAdherence();
  const disease = state.profile.disease;
  const todayKey = dateKeyLocal();

  const [medicines, setMedicines] = useState([]);
  const [medLoad, setMedLoad] = useState({ phase: 'idle', error: null });
  const [progress, setProgress] = useState(null);
  const [statusMap, setStatusMap] = useState({});
  const [newName, setNewName] = useState('');
  const [newDosage, setNewDosage] = useState('');
  const [newTime24, setNewTime24] = useState('09:00');
  const [newWeekdays, setNewWeekdays] = useState(() => [...ROUTINE_WEEKDAY_ORDER]);
  const [editingId, setEditingId] = useState(null);
  const [smsTo, setSmsTo] = useState('');
  const [smsBody, setSmsBody] = useState('mediTrack routine test');
  const [caretakerPhone, setCaretakerPhone] = useState('');
  const [notifMsg, setNotifMsg] = useState('');
  const [browserNotifPermission, setBrowserNotifPermission] = useState(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported',
  );

  const refreshNotifPermission = useCallback(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setBrowserNotifPermission(Notification.permission);
    }
  }, []);

  const { icon, diseaseDisplay } = useMemo(() => {
    const data = routineData[disease];
    const hasDisease = Boolean(disease && routineData[disease]);
    return {
      icon: hasDisease ? (data?.icon ?? '📋') : '📋',
      diseaseDisplay: disease && diseaseLabels[disease] ? diseaseLabels[disease] : '—',
    };
  }, [disease]);

  const reloadMedicines = useCallback(async () => {
    if (!disease) {
      setMedicines([]);
      return;
    }
    setMedLoad({ phase: 'loading', error: null });
    try {
      const rows = await fetchRoutineMedicines(disease);
      setMedicines(Array.isArray(rows) ? rows : []);
      setMedLoad({ phase: 'done', error: null });
    } catch (e) {
      setMedicines([]);
      setMedLoad({
        phase: 'error',
        error: e instanceof Error ? e.message : 'Could not load medicines',
      });
    }
  }, [disease]);

  useEffect(() => {
    reloadMedicines();
  }, [reloadMedicines]);

  useEffect(() => {
    if (!disease) {
      setProgress(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const p = await fetchRoutineProgress(disease, 7, todayKey);
        if (!cancelled) setProgress(p);
      } catch {
        if (!cancelled) setProgress(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [disease, todayKey, medicines.length]);

  useEffect(() => {
    if (!disease) {
      setStatusMap({});
      return;
    }
    let cancelled = false;
    const tick = async () => {
      try {
        const data = await fetchRoutineDayStatus(disease, todayKey, todayKey, minutesFromMidnight());
        if (cancelled || !data?.rows) return;
        const m = {};
        for (const r of data.rows) {
          m[r.medication_id] = r.status;
        }
        setStatusMap(m);
      } catch {
        if (!cancelled) setStatusMap({});
      }
    };
    tick();
    const id = window.setInterval(tick, 45_000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [disease, todayKey, medicines.length]);

  const mergedRows = useMemo(() => {
    if (!disease) return [];
    const staticR = routineData[disease]?.routines ?? [];
    const rows = [];
    staticR.forEach((item, index) => {
      rows.push({
        taskKey: `${disease}-${index}`,
        taskTitle: item.task,
        scheduledTime: item.time,
        dosage: '',
        disease,
        staticIndex: index,
        isCustom: false,
        serverMedicineId: null,
        weekdays: undefined,
      });
    });
    for (const m of medicines) {
      rows.push({
        taskKey: `${disease}-c-${m.id}`,
        taskTitle: m.name,
        scheduledTime: m.time_ampm,
        dosage: m.dosage || '',
        disease,
        isCustom: true,
        customId: String(m.id),
        serverMedicineId: m.id,
        weekdays: m.weekdays,
      });
    }
    return rows;
  }, [disease, medicines]);

  const isTaskDone = useCallback(
    (taskKey, dayKey) => isTaskCompletedForDay(taskKey, dayKey, state),
    [state],
  );

  const { active: alarmActive, close: alarmClose, snooze: alarmSnooze } = useRoutineAlarms({
    items: mergedRows,
    isTaskDone,
    enabled: Boolean(disease && mergedRows.length),
  });

  const silenceAlarmRef = useRef(false);
  const alarmRef = useRef(null);
  useEffect(() => {
    alarmRef.current = alarmActive;
  }, [alarmActive]);

  useEffect(() => {
    silenceAlarmRef.current = false;
  }, [alarmActive?.taskKey]);

  useEffect(() => {
    return installRoutineAlarmAudioPriming();
  }, []);

  /** First Routine visit this browser session: prompt for notification permission (FCM needs granted). */
  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return undefined;
    if (localStorage.getItem('meditrack_routine_auto_prompt_done')) return undefined;
    if (sessionStorage.getItem('meditrack_routine_auto_prompt_scheduled')) return undefined;
    sessionStorage.setItem('meditrack_routine_auto_prompt_scheduled', '1');
    const id = window.setTimeout(() => {
      if (Notification.permission !== 'default') {
        localStorage.setItem('meditrack_routine_auto_prompt_done', '1');
        refreshNotifPermission();
        return;
      }
      void requestNotificationPermission().then((perm) => {
        refreshNotifPermission();
        localStorage.setItem('meditrack_routine_auto_prompt_done', '1');
        if (perm === 'granted' && isRoutineFcmConfigured()) {
          void initRoutineFcm().then((r) => {
            if (!r.ok && r.reason !== 'not_configured') {
              setNotifMsg((prev) => prev || `Push: ${r.reason}`);
            }
          });
        }
      });
    }, 1200);
    return () => window.clearTimeout(id);
  }, [refreshNotifPermission]);

  useEffect(() => {
    refreshNotifPermission();
  }, [refreshNotifPermission]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    if (browserNotifPermission !== 'granted') return undefined;
    if (!isRoutineFcmConfigured()) return undefined;
    let cancelled = false;
    void initRoutineFcm().then((r) => {
      if (cancelled || r.ok) return;
      if (r.reason !== 'not_configured' && r.reason !== 'permission') {
        setNotifMsg((prev) => prev || `Push setup: ${r.reason}`);
      }
    });
    return () => {
      cancelled = true;
      disposeRoutineFcmListeners();
    };
  }, [browserNotifPermission]);

  useEffect(() => {
    if (!alarmActive) return;
    postRoutineAlarmEvent({
      action: 'fired',
      medication_id: alarmActive.serverMedicineId ?? null,
      detail: alarmActive.taskTitle,
    }).catch(() => {});
  }, [alarmActive?.taskKey]);

  const handleAiMedicineTaken = useCallback(
    async ({ confidence }) => {
      silenceAlarmRef.current = true;
      cancelSpeech();
      const act = alarmRef.current;
      if (!act) return;
      const completed_at = new Date().toISOString();
      const adherencePayload = {
        status: 'taken',
        detected_by_ai: true,
        completed_at,
        confidence_score: confidence,
        adherence_status: 'taken',
        ...(act.serverMedicineId != null ? { medicine_id: act.serverMedicineId } : {}),
      };
      if (act.isCustom) {
        completeTask(act.disease, 0, { taskKey: act.taskKey, adherencePayload });
      } else {
        completeTask(act.disease, act.staticIndex, { adherencePayload });
      }
      await postRoutineAlarmEvent({
        action: 'ai_taken',
        medication_id: act.serverMedicineId ?? null,
        detail: `${act.taskTitle}|conf=${confidence}`,
      }).catch(() => {});
      showMedicineNotification('mediTrack', `Medicine taken detected (${Math.round(confidence)}% confidence)`);
      window.setTimeout(() => {
        alarmClose();
        reloadMedicines();
      }, 500);
    },
    [alarmClose, completeTask, reloadMedicines],
  );

  const handleAlarmMissedDeadline = useCallback(async () => {
    const act = alarmRef.current;
    if (!act) return;
    silenceAlarmRef.current = true;
    cancelSpeech();
    await postRoutineAlarmEvent({
      action: 'missed_timeout',
      medication_id: act.serverMedicineId ?? null,
      detail: act.taskTitle,
    }).catch(() => {});
    if (caretakerPhone.trim()) {
      await postCaretakerMissed({
        caretaker_phone_e164: caretakerPhone.trim(),
        patient_label: state.profile.name || 'Patient',
        medicine_name: act.taskTitle,
        scheduled_time: act.scheduledTime,
      }).catch(() => {});
    }
    showMedicineNotification('Routine', 'Dose window ended — marked missed; caretaker notified if configured.');
    alarmClose();
    reloadMedicines();
  }, [alarmClose, caretakerPhone, reloadMedicines, state.profile.name]);

  const logTaken = useCallback(async () => {
    silenceAlarmRef.current = true;
    cancelSpeech();
    const act = alarmRef.current;
    if (!act) return;
    if (act.isCustom) {
      completeTask(act.disease, 0, { taskKey: act.taskKey });
    } else {
      completeTask(act.disease, act.staticIndex);
    }
    await postRoutineAlarmEvent({
      action: 'taken',
      medication_id: act.serverMedicineId ?? null,
    }).catch(() => {});
    alarmClose();
    reloadMedicines();
  }, [alarmClose, completeTask, reloadMedicines]);

  const handleSnooze = useCallback(async () => {
    silenceAlarmRef.current = true;
    cancelSpeech();
    const act = alarmRef.current;
    await postRoutineAlarmEvent({
      action: 'snooze',
      medication_id: act?.serverMedicineId ?? null,
    }).catch(() => {});
    alarmSnooze();
  }, [alarmSnooze]);

  const handleDismiss = useCallback(async () => {
    silenceAlarmRef.current = true;
    cancelSpeech();
    const act = alarmRef.current;
    await postRoutineAlarmEvent({
      action: 'dismiss',
      medication_id: act?.serverMedicineId ?? null,
    }).catch(() => {});
    alarmClose();
  }, [alarmClose]);

  async function submitMedicine(e) {
    e.preventDefault();
    if (!disease) return;
    const name = newName.trim();
    if (!name) return;
    const mins = parseHHmm24ToMinutes(newTime24);
    const time_ampm = mins != null ? formatMinutesAsClock(mins) : '9:00 AM';
    try {
      if (editingId) {
        await updateRoutineMedicine(editingId, {
          name,
          dosage: newDosage.trim(),
          time_ampm,
          weekdays: newWeekdays,
        });
      } else {
        await createRoutineMedicine({
          disease,
          name,
          dosage: newDosage.trim(),
          time_ampm,
          weekdays: newWeekdays,
        });
      }
      setNewName('');
      setNewDosage('');
      setNewTime24('09:00');
      setNewWeekdays([...ROUTINE_WEEKDAY_ORDER]);
      setEditingId(null);
      await reloadMedicines();
    } catch (err) {
      setNotifMsg(err instanceof Error ? err.message : 'Save failed');
    }
  }

  function startEdit(m) {
    setEditingId(m.id);
    setNewName(m.name);
    setNewDosage(m.dosage || '');
    setNewTime24(clockToHHmm24(m.time_ampm));
    setNewWeekdays(m.weekdays?.length ? [...m.weekdays] : [...ROUTINE_WEEKDAY_ORDER]);
  }

  async function handleDeleteMedicine(id) {
    try {
      await deleteRoutineMedicine(id);
      await reloadMedicines();
    } catch (err) {
      setNotifMsg(err instanceof Error ? err.message : 'Delete failed');
    }
  }

  async function sendTestSms() {
    try {
      const r = await postRoutineSms({ to_e164: smsTo.trim(), body: smsBody.trim() });
      setNotifMsg(r?.ok ? 'SMS queued / sent' : r?.message || 'SMS failed');
    } catch (e) {
      setNotifMsg(e instanceof Error ? e.message : 'SMS error');
    }
  }

  async function sendCaretakerMissed() {
    if (!alarmActive || !caretakerPhone.trim()) {
      setNotifMsg('Set caretaker E.164 phone');
      return;
    }
    try {
      await postCaretakerMissed({
        caretaker_phone_e164: caretakerPhone.trim(),
        patient_label: state.profile.name || 'Patient',
        medicine_name: alarmActive.taskTitle,
        scheduled_time: alarmActive.scheduledTime,
      });
      setNotifMsg('Caretaker SMS requested');
    } catch (e) {
      setNotifMsg(e instanceof Error ? e.message : 'Caretaker SMS failed');
    }
  }

  return (
    <div className="routine-page">
      <Navbar />
      <RoutineAlarmFullscreen
        active={alarmActive}
        dosage={alarmActive?.dosage || ''}
        silenceAlarmRef={silenceAlarmRef}
        onMedicineTaken={logTaken}
        onSnooze={handleSnooze}
        onDismiss={handleDismiss}
        onAiMedicineTaken={handleAiMedicineTaken}
        onAlarmMissedDeadline={handleAlarmMissedDeadline}
        onNotifyBrowser={() => {
          if ('Notification' in window && Notification.permission === 'default') {
            requestNotificationPermission();
          }
        }}
      />
      <div className="routine-inner">
        <header className="routine-header">
          <div className="routine-header__text">
            <p className="routine-eyebrow">Care plan</p>
            <h1>Daily routine</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Medicine schedule, alarms, notifications, and vision assist live only on this page.
            </p>
          </div>
          <div className="disease-icon" aria-hidden title={diseaseDisplay}>
            {icon}
          </div>
        </header>

        <AccountSessionCard layout="routine" />

        {isDemoMode() ? (
          <div className="demo-mode-banner" role="status">
            <strong>Demo mode</strong>
            <p>
              Tasks below are sample entries for presentations only. Turn off with{' '}
              <code>VITE_DEMO</code> in your env when not demoing.
            </p>
          </div>
        ) : null}

        {progress ? (
          <section className="mb-6 rounded-3xl border border-teal-200/60 bg-white/90 p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900/80">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">Weekly adherence</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">Based on scheduled doses in the last 7 days</p>
              </div>
              <div className="text-right">
                <p className="text-3xl font-black text-teal-600 dark:text-teal-400">
                  {progress.weekly_completion_pct}%
                </p>
                <p className="text-xs font-semibold uppercase text-slate-400">completion</p>
              </div>
            </div>
            <div className="mt-4 flex h-36 items-end gap-1.5">
              {progress.days?.map((d) => (
                <div key={d.date} className="flex flex-1 flex-col items-center justify-end">
                  <div
                    className="w-full rounded-t-lg bg-gradient-to-t from-teal-600 to-emerald-400 transition-all"
                    style={{
                      height: `${Math.max(10, Math.round((d.taken / Math.max(1, d.scheduled)) * 100))}%`,
                      maxHeight: '100%',
                    }}
                    title={`${d.date}: ${d.taken}/${d.scheduled}`}
                  />
                  <span className="mt-1 max-w-[3rem] truncate text-[10px] text-slate-500">{d.date.slice(5)}</span>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        <section className="routine-setup-card" aria-labelledby="routine-setup-title">
          <h2 id="routine-setup-title" className="routine-setup-card__title">
            Your details
          </h2>
          <div className="routine-setup-grid">
            <label className="routine-field">
              <span className="routine-field__label">Name</span>
              <input
                type="text"
                className="routine-inline-input"
                value={state.profile.name}
                onChange={(e) => setProfile({ name: e.target.value })}
                placeholder="Your name"
                aria-label="Patient name"
              />
            </label>
            <label className="routine-field">
              <span className="routine-field__label">Age</span>
              <input
                type="number"
                min={1}
                max={120}
                className="routine-inline-input routine-inline-input--narrow"
                value={state.profile.age ?? ''}
                onChange={(e) => {
                  const raw = e.target.value;
                  if (raw === '') {
                    setProfile({ age: null });
                    return;
                  }
                  const v = Number.parseInt(raw, 10);
                  if (Number.isFinite(v) && v >= 1 && v <= 120) {
                    setProfile({ age: v });
                  }
                }}
                aria-label="Age in years"
              />
            </label>
            <label className="routine-field routine-field--full">
              <span className="routine-field__label">Condition</span>
              <select
                id="diseaseSelect"
                className="routine-setup-select"
                value={disease}
                onChange={(e) => setProfile({ disease: e.target.value })}
                aria-label="Condition profile"
              >
                <option value="">Select condition</option>
                <option value="Diabetes">{diseaseLabels.Diabetes}</option>
                <option value="BP">{diseaseLabels.BP}</option>
                <option value="Asthma">{diseaseLabels.Asthma}</option>
              </select>
            </label>
          </div>
        </section>

        {disease ? (
          <section className="mb-6 rounded-3xl border border-slate-200 bg-slate-50/90 p-5 dark:border-slate-700 dark:bg-slate-900/50">
            <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">Routine notifications</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Browser alerts, Firebase Cloud Messaging (background push when configured), optional SMS (Twilio), and
              caretaker missed-dose ping — configured here only.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
                onClick={() =>
                  void requestNotificationPermission().then((perm) => {
                    refreshNotifPermission();
                    if (perm === 'granted') {
                      setNotifMsg('Notification permission granted');
                      if (isRoutineFcmConfigured()) {
                        void initRoutineFcm().then((r) => {
                          if (!r.ok && r.reason !== 'not_configured') {
                            setNotifMsg(`Notification permission granted — push: ${r.reason}`);
                          }
                        });
                      }
                    } else if (perm === 'denied') {
                      setNotifMsg('Notifications blocked — enable them in browser settings for this site');
                    } else {
                      setNotifMsg('Notification permission dismissed');
                    }
                  })
                }
              >
                Enable browser notifications
              </button>
            </div>
            {browserNotifPermission === 'granted' && isRoutineFcmConfigured() ? (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                FCM is active for this device when <code className="rounded bg-slate-200 px-1 dark:bg-slate-800">npm run dev</code>{' '}
                or build has synced <code className="rounded bg-slate-200 px-1 dark:bg-slate-800">firebase-messaging-sw.js</code>{' '}
                from <code className="rounded bg-slate-200 px-1 dark:bg-slate-800">.env</code>.
              </p>
            ) : browserNotifPermission === 'granted' && !isRoutineFcmConfigured() ? (
              <p className="mt-2 text-xs text-amber-800 dark:text-amber-200">
                Add all <code className="rounded bg-amber-100 px-1 dark:bg-amber-950">VITE_FIREBASE_*</code> keys and{' '}
                <code className="rounded bg-amber-100 px-1 dark:bg-amber-950">VITE_FIREBASE_VAPID_KEY</code>, then restart dev
                / rebuild so the service worker matches.
              </p>
            ) : null}
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <label className="block text-xs font-bold uppercase text-slate-500">
                SMS test (E.164)
                <input
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-950"
                  value={smsTo}
                  onChange={(e) => setSmsTo(e.target.value)}
                  placeholder="+15551234567"
                />
              </label>
              <label className="block text-xs font-bold uppercase text-slate-500">
                Message
                <input
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-950"
                  value={smsBody}
                  onChange={(e) => setSmsBody(e.target.value)}
                />
              </label>
            </div>
            <button
              type="button"
              className="mt-3 rounded-xl border border-teal-500 px-4 py-2 text-sm font-semibold text-teal-700 dark:text-teal-300"
              onClick={sendTestSms}
            >
              Send SMS (Twilio)
            </button>
            <label className="mt-4 block text-xs font-bold uppercase text-slate-500">
              Caretaker phone (E.164) for missed dose SMS
              <input
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-950"
                value={caretakerPhone}
                onChange={(e) => setCaretakerPhone(e.target.value)}
                placeholder="+15559876543"
              />
            </label>
            <button
              type="button"
              className="mt-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
              disabled={!alarmActive}
              onClick={sendCaretakerMissed}
            >
              Send missed alert (uses active alarm medicine)
            </button>
            {notifMsg ? <p className="mt-2 text-sm text-teal-700 dark:text-teal-300">{notifMsg}</p> : null}
          </section>
        ) : null}

        {!disease ? (
          <p className="routine-setup-hint" role="status">
            Select a <strong>Condition</strong> in &quot;Your details&quot; above to add medicines and set alarm times
            with <strong>AM / PM</strong> buttons.
          </p>
        ) : null}

        {disease ? (
          <form className="routine-add-form" onSubmit={submitMedicine}>
            <h2>{editingId ? 'Edit medicine' : 'Add medicine to schedule'}</h2>
            {medLoad.phase === 'error' ? (
              <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                API: {medLoad.error}. Start FastAPI and run <code>npm run build</code> in <code>frontend/</code> if you
                serve from Python.
              </p>
            ) : null}
            <div className="routine-add-grid">
              <label className="routine-add-label">
                Medicine name
                <input
                  className="routine-inline-input"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Metformin"
                  required
                />
              </label>
              <label className="routine-add-label">
                Dosage
                <input
                  className="routine-inline-input"
                  value={newDosage}
                  onChange={(e) => setNewDosage(e.target.value)}
                  placeholder="500 mg"
                />
              </label>
              <div className="routine-add-label routine-add-label--time">
                <span id="routine-alarm-time-label">Alarm time</span>
                <RoutineAlarmTimePicker
                  id="routine-alarm-time"
                  value={newTime24}
                  onChange={setNewTime24}
                />
              </div>
              <button type="submit" className="routine-add-submit">
                {editingId ? 'Save changes' : 'Add medicine'}
              </button>
            </div>
            {editingId ? (
              <button
                type="button"
                className="mt-2 text-sm font-semibold text-slate-600 underline dark:text-slate-300"
                onClick={() => {
                  setEditingId(null);
                  setNewName('');
                  setNewDosage('');
                  setNewTime24('09:00');
                  setNewWeekdays([...ROUTINE_WEEKDAY_ORDER]);
                }}
              >
                Cancel edit
              </button>
            ) : null}
            <fieldset className="routine-add-weekdays">
              <legend className="routine-add-weekdays__legend">Days</legend>
              <p className="routine-add-weekdays__hint">Alarms only on selected days (local time).</p>
              <div className="routine-weekday-toggles" role="group" aria-label="Weekdays for this medicine">
                {ROUTINE_WEEKDAY_TOGGLE_ORDER.map((d) => {
                  const on = newWeekdays.includes(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      className={`routine-weekday-toggle${on ? ' is-on' : ''}`}
                      onClick={() => {
                        setNewWeekdays((prev) => {
                          const set = new Set(prev);
                          if (set.has(d)) {
                            if (set.size <= 1) return prev;
                            set.delete(d);
                          } else {
                            set.add(d);
                          }
                          return normalizeRoutineWeekdays([...set]);
                        });
                      }}
                      aria-pressed={on}
                    >
                      {ROUTINE_WEEKDAY_LABELS[d]}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </form>
        ) : null}

        <section className="routine-task-list" aria-label="Medicine schedule for today">
          {mergedRows.length === 0 ? (
            <p className="routine-empty">
              {!disease
                ? 'Choose a condition above, then your schedule will show here.'
                : 'No medicines yet — add one with the form above.'}
            </p>
          ) : null}
          <AnimatePresence>
            {mergedRows.map((row) => {
              const done = isTaskDone(row.taskKey, todayKey, state);
              const apiStatus = row.serverMedicineId != null ? statusMap[row.serverMedicineId] : null;
              let statusLabel = 'Pending';
              if (done) statusLabel = 'Taken';
              else if (apiStatus === 'missed') statusLabel = 'Missed';
              else if (apiStatus === 'pending') statusLabel = 'Pending';

              return (
                <motion.div
                  key={row.taskKey}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="routine-item-card"
                >
                  <div className="left">
                    <div className="time-icon" aria-hidden>
                      💊
                    </div>
                    <div className="task">
                      <h3>{row.taskTitle}</h3>
                      <p>
                        <span className="routine-task-time">{row.scheduledTime}</span>
                        {row.dosage ? (
                          <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                            {row.dosage}
                          </span>
                        ) : null}
                        {row.isCustom ? <span className="routine-pill">Scheduled</span> : <span className="routine-pill">Preset</span>}
                      </p>
                      {row.isCustom && row.weekdays ? (
                        <p className="routine-task-days">{formatRoutineWeekdaysSummary(row.weekdays)}</p>
                      ) : null}
                      <p className="mt-1 text-xs font-bold uppercase tracking-wide text-teal-700 dark:text-teal-300">
                        Status: {statusLabel}
                      </p>
                    </div>
                  </div>
                  <div className="routine-item-actions">
                    {row.isCustom ? (
                      <>
                        <button
                          type="button"
                          className="routine-delete-btn"
                          onClick={() => {
                            const m = medicines.find((x) => x.id === row.serverMedicineId);
                            if (m) startEdit(m);
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="routine-delete-btn"
                          onClick={() => handleDeleteMedicine(row.serverMedicineId)}
                        >
                          Remove
                        </button>
                      </>
                    ) : null}
                    <button
                      type="button"
                      className={`done-btn${done ? ' is-done' : ''}`}
                      onClick={() =>
                        row.isCustom
                          ? completeTask(disease, 0, { taskKey: row.taskKey })
                          : completeTask(disease, row.staticIndex)
                      }
                      disabled={done}
                    >
                      {done ? 'Taken ✓' : 'Mark taken'}
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </section>

        <p className="routine-footnote">{ROUTINE_SUPPORT_DISCLAIMER}</p>
      </div>
    </div>
  );
}
