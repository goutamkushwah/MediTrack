import { useCallback, useEffect, useState } from 'react';
import Navbar from '../components/Navbar.jsx';
import Button from '../components/Button.jsx';
import {
  alertsListMine,
  alertsMarkAllRead,
  alertsMarkRead,
} from '../api/alertsApi.js';
import '../styles/dashboard.css';
import '../components/RegisterForm.css';

function severityClass(sev) {
  const s = String(sev || '').toLowerCase();
  if (s === 'critical' || s === 'warn') return 'insights-card--warn';
  return 'insights-card--info';
}

export default function Alerts() {
  const [items, setItems] = useState([]);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setErr('');
    setLoading(true);
    try {
      const rows = await alertsListMine({ limit: 150 });
      setItems(Array.isArray(rows) ? rows : []);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not load alerts');
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const unread = items.filter((a) => !a.read_at).length;

  const markOne = async (id) => {
    setErr('');
    try {
      await alertsMarkRead(id);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not mark read');
    }
  };

  const markAll = async () => {
    setErr('');
    try {
      await alertsMarkAllRead();
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not mark all read');
    }
  };

  return (
    <div className="dashboard-layout">
      <Navbar />
      <main className="main">
        <div className="dashboard-main-inner">
          <div className="topbar">
            <div>
              <h1>Alerts</h1>
              <p>
                SOS notices, messages from your care team, and other in-app notifications. Open this page
                anytime to review what needs attention.
              </p>
            </div>
            <div className="topbar__aside">
              {unread > 0 ? (
                <Button type="button" variant="primary" onClick={markAll} disabled={loading}>
                  Mark all read
                </Button>
              ) : null}
            </div>
          </div>

          {err ? (
            <div className="dashboard-banner dashboard-banner--danger" role="alert">
              <strong>Error</strong>
              <p>{err}</p>
            </div>
          ) : null}

          {loading ? (
            <p className="patient-panel__lead" role="status">
              Loading alerts…
            </p>
          ) : null}

          {!loading && items.length === 0 ? (
            <section className="patient-panel">
              <p className="patient-panel__lead">You have no alerts yet.</p>
            </section>
          ) : null}

          {!loading && items.length > 0 ? (
            <section className="patient-panel" style={{ marginBottom: 40 }}>
              <p className="patient-panel__lead" style={{ marginBottom: 16 }}>
                {unread > 0 ? (
                  <>
                    <strong>{unread}</strong> unread
                  </>
                ) : (
                  'All caught up — no unread alerts.'
                )}
              </p>
              <ul className="insights-list" style={{ listStyle: 'none', padding: 0 }}>
                {items.map((a) => (
                  <li key={a.id} className={`insights-card ${severityClass(a.severity)}`}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 }}>
                      <div style={{ flex: '1 1 220px' }}>
                        <strong>{a.title}</strong>
                        <span className="patient-panel__lead" style={{ marginLeft: 8 }}>
                          {a.category} · {a.severity}
                        </span>
                        {a.body ? <p style={{ marginTop: 8 }}>{a.body}</p> : null}
                        <p className="patient-panel__lead" style={{ marginTop: 8 }}>
                          {a.read_at ? `Read ${String(a.read_at)}` : 'Unread'} · {String(a.created_at)}
                        </p>
                      </div>
                      {!a.read_at ? (
                        <Button type="button" variant="dark" onClick={() => markOne(a.id)}>
                          Mark read
                        </Button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </main>
    </div>
  );
}
