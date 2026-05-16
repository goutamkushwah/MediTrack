import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { FaUserCircle, FaUserMd, FaShieldAlt } from 'react-icons/fa';
import Navbar from '../components/Navbar.jsx';
import AccountSessionCard from '../components/AccountSessionCard.jsx';
import StatCard from '../components/StatCard.jsx';
import { useAdherence } from '../hooks/useAdherence.js';
import { buildDashboardStats, getAlertBanner } from '../adherence/dashboardMetrics.js';
import { generateInsights } from '../adherence/insights.js';
import { diseaseLabels } from '../data/routineData.js';
import { isDemoMode } from '../demoMode.js';
import { isAdherenceApiEnabled } from '../api/config.js';
import { getStoredUser } from '../auth/session.js';
import '../styles/dashboard.css';

function firstNameFromUser(user) {
  if (!user?.full_name) return '';
  const part = String(user.full_name).trim().split(/\s+/)[0];
  return part || '';
}

function DoctorRoleDashboard({ user }) {
  const name = user?.full_name || 'Doctor';
  const first = firstNameFromUser(user);
  return (
    <>
      <Navbar />
      <div className="dashboard-layout">
        <main className="main">
          <div className="dashboard-main-inner role-dashboard">
            <div className="topbar role-dashboard-topbar role-dashboard-topbar--doctor">
              <div>
                <p className="role-dashboard-eyebrow">Clinical workspace</p>
                <h1>Welcome, {first || name}</h1>
                <p>
                  You are signed in as a care provider. Patient-facing pages such as{' '}
                  <strong>Our Dr</strong> are hidden from your menu — use your workspace to manage
                  care.
                </p>
              </div>
              <div className="topbar__aside">
                <div className="profile" aria-hidden>
                  <FaUserMd className="profile__avatar-icon role-dashboard-hero-icon" />
                </div>
              </div>
            </div>

            <AccountSessionCard layout="dashboard" />

            <div className="role-dashboard-grid">
              <Link to="/doctor" className="role-dashboard-card role-dashboard-card--primary">
                <span className="role-dashboard-card__badge">Open</span>
                <h2>Doctor workspace</h2>
                <p>
                  Prescriptions, appointments, patient reports, reminders, and emergency alerts for
                  your panel.
                </p>
                <span className="role-dashboard-card__cta">Go to workspace →</span>
              </Link>
              <div className="role-dashboard-card">
                <h2>Quick orientation</h2>
                <ul className="role-dashboard-list">
                  <li>Use <strong>Routine</strong> only if you are reviewing the demo patient flow.</li>
                  <li>Account details below stay in sync with your login on this device.</li>
                </ul>
              </div>
            </div>
          </div>
        </main>
      </div>
    </>
  );
}

function AdminRoleDashboard({ user }) {
  const first = firstNameFromUser(user);
  return (
    <>
      <Navbar />
      <div className="dashboard-layout">
        <main className="main">
          <div className="dashboard-main-inner role-dashboard">
            <div className="topbar role-dashboard-topbar role-dashboard-topbar--admin">
              <div>
                <p className="role-dashboard-eyebrow">Administration</p>
                <h1>Welcome, {first || 'Administrator'}</h1>
                <p>
                  Signed in as <strong>{user?.email}</strong>. Open the admin console to manage
                  users and platform settings.
                </p>
              </div>
              <div className="topbar__aside">
                <div className="profile" aria-hidden>
                  <FaShieldAlt className="profile__avatar-icon role-dashboard-hero-icon" />
                </div>
              </div>
            </div>

            <AccountSessionCard layout="dashboard" />

            <div className="role-dashboard-grid">
              <Link to="/admin" className="role-dashboard-card role-dashboard-card--admin">
                <span className="role-dashboard-card__badge">Console</span>
                <h2>Admin dashboard</h2>
                <p>User directory, suspensions, and operational controls for mediTrack.</p>
                <span className="role-dashboard-card__cta">Open admin console →</span>
              </Link>
              <div className="role-dashboard-card">
                <h2>Security reminder</h2>
                <p className="role-dashboard-muted">
                  Sign out when finished on a shared workstation. Sensitive actions are only
                  available inside the admin console.
                </p>
              </div>
            </div>
          </div>
        </main>
      </div>
    </>
  );
}

function PatientRoleDashboard({ user }) {
  const { state, setProfile, hydration } = useAdherence();
  const apiOn = isAdherenceApiEnabled();

  const stats = useMemo(() => buildDashboardStats(state), [state]);
  const banner = useMemo(() => getAlertBanner(state), [state]);
  const insights = useMemo(() => generateInsights(state), [state]);

  const disease = state.profile.disease;
  const first = firstNameFromUser(user);

  const handleNotify = () => {
    window.alert(
      'Caregiver notifications are not enabled in this build. Use your clinic or caregiver channel for urgent help.',
    );
  };

  const pageHeading = useMemo(() => {
    if (!user) return 'Your care dashboard';
    return first ? `Welcome back, ${first}` : 'Your care dashboard';
  }, [user, first]);

  const pageSubheading = useMemo(() => {
    if (!user) {
      return 'Sign in to personalize this view.';
    }
    if (!apiOn) {
      return 'Adherence metrics from data saved on this device.';
    }
    if (hydration.phase === 'loading') {
      return 'Loading…';
    }
    if (hydration.error) {
      return 'Showing saved data on this device.';
    }
    return 'Your snapshot for today.';
  }, [user, apiOn, hydration.phase, hydration.error]);

  return (
    <>
      <Navbar />
      <div className="dashboard-layout">
        <main className="main">
          <div className="dashboard-main-inner">
            <div className="topbar">
              <div>
                <p className="role-dashboard-eyebrow role-dashboard-eyebrow--patient">
                  {user ? 'Patient overview' : 'Overview'}
                </p>
                <h1>{pageHeading}</h1>
                <p>{pageSubheading}</p>
              </div>
              <div className="topbar__aside">
                <div className="profile" aria-hidden>
                  <FaUserCircle className="profile__avatar-icon" />
                </div>
              </div>
            </div>

            <AccountSessionCard layout="dashboard" />

            {!user ? (
              <div className="dashboard-banner dashboard-banner--info guest-dashboard-cta" role="status">
                <strong>Personalize this dashboard</strong>
                <p>
                  <Link to="/login">Sign in</Link> or <Link to="/register">create an account</Link> to
                  attach this view to your care record and enable server sync when the API is
                  running.
                </p>
              </div>
            ) : null}

            {isDemoMode() ? (
              <div className="demo-mode-banner" role="status">
                <strong>Demo mode</strong>
                <p>
                  Sample routine tasks are shown for walkthroughs only (set with{' '}
                  <code>VITE_DEMO=true</code>
                  ). Not a real care plan.
                </p>
              </div>
            ) : null}

            {apiOn && hydration.error ? (
              <div className="dashboard-banner dashboard-banner--danger" role="alert">
                <strong>Could not sync with the database</strong>
                <p>{hydration.error}</p>
                <p className="dashboard-banner__hint">
                  Start the API on port 5055 from the <code>backend</code> folder, or set{' '}
                  <code>VITE_DISABLE_ADHERENCE_API=true</code> to work offline only.
                </p>
              </div>
            ) : null}

            {apiOn && hydration.phase === 'loading' ? (
              <div className="dashboard-sync-loading" role="status" aria-live="polite">
                <span className="dashboard-sync-loading__spinner" aria-hidden />
                Loading…
              </div>
            ) : null}

            {banner ? (
              <div
                className={`dashboard-banner dashboard-banner--${banner.type}`}
                role="status"
              >
                <strong>{banner.title}</strong>
                <p>{banner.body}</p>
              </div>
            ) : null}

            <div className={`stats${apiOn && hydration.phase === 'loading' ? ' stats--muted' : ''}`}>
              {stats.map((s) => (
                <StatCard key={s.title} title={s.title} value={s.value} />
              ))}
            </div>

            <section className="insights-section" aria-labelledby="insights-heading">
              <h2 id="insights-heading" className="insights-section__title">
                Insight assistant <span className="insights-section__hint">(rule-based)</span>
              </h2>
              <ul className="insights-list">
                {insights.map((item) => (
                  <li
                    key={item.id}
                    className={`insights-card insights-card--${item.severity}`}
                  >
                    <h3>{item.title}</h3>
                    <p>{item.detail}</p>
                  </li>
                ))}
              </ul>
            </section>

            <div className="patient-section">
              <div className="patient-panel">
                <h2>Patient profile</h2>
                <div className="info-grid">
                  <div className="info-grid__field">
                    <span>Name</span>
                    <input
                      type="text"
                      className="dashboard-inline-input"
                      value={state.profile.name ?? ''}
                      onChange={(e) => setProfile({ name: e.target.value })}
                      placeholder="Patient name"
                      aria-label="Patient name"
                    />
                  </div>
                  <div className="info-grid__field">
                    <span>Condition profile</span>
                    <select
                      id="dash-disease"
                      className="dashboard-select"
                      value={disease}
                      onChange={(e) => setProfile({ disease: e.target.value })}
                      aria-label="Condition profile"
                    >
                      <option value="">Select condition</option>
                      <option value="Diabetes">{diseaseLabels.Diabetes}</option>
                      <option value="BP">{diseaseLabels.BP}</option>
                      <option value="Asthma">{diseaseLabels.Asthma}</option>
                    </select>
                  </div>
                  <div className="info-grid__field">
                    <span>Age</span>
                    <input
                      type="number"
                      min={1}
                      max={120}
                      className="dashboard-inline-input dashboard-inline-input--narrow"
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
                      placeholder="Years"
                      aria-label="Age in years"
                    />
                  </div>
                  <div>
                    <span>Care note</span>
                    <h3 className="dashboard-muted-inline">—</h3>
                  </div>
                </div>
              </div>
              <div className="alert-box">
                <h2>Caregiver alert</h2>
                <p>
                  When enabled, alerts can notify a trusted contact if doses are missed or you need
                  help staying on schedule.
                </p>
                <button type="button" onClick={handleNotify}>
                  Notify trusted contact
                </button>
              </div>
            </div>

            <div className="routine-section">
              <h2>Today&apos;s schedule snapshot</h2>
              <p className="routine-section__note">
                Complete tasks on the <strong>Routine</strong> tab — stats and insights update
                automatically.
              </p>
            </div>
          </div>
        </main>
      </div>
    </>
  );
}

export default function Dashboard() {
  const user = getStoredUser();
  const role = String(user?.role || '').toLowerCase();

  if (role === 'doctor' && user) {
    return <DoctorRoleDashboard user={user} />;
  }
  if (role === 'admin' && user) {
    return <AdminRoleDashboard user={user} />;
  }
  return <PatientRoleDashboard user={user} />;
}
