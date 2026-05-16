import { useCallback, useEffect, useState } from 'react';
import Navbar from '../components/Navbar.jsx';
import Button from '../components/Button.jsx';
import { adminAnalytics, adminDeleteUser, adminListUsers, adminSetRole, adminSetSuspend } from '../api/adminApi.js';
import '../styles/dashboard.css';
import '../components/RegisterForm.css';

export default function AdminDashboard() {
  const [analytics, setAnalytics] = useState(null);
  const [users, setUsers] = useState([]);
  const [q, setQ] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    setErr('');
    try {
      const [a, u] = await Promise.all([adminAnalytics(), adminListUsers(q, roleFilter)]);
      setAnalytics(a);
      setUsers(Array.isArray(u) ? u : []);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Load failed');
    }
  }, [q, roleFilter]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="dashboard-layout">
      <Navbar />
      <main className="main">
        <div className="dashboard-main-inner">
          <div className="topbar">
            <div>
              <h1>Admin</h1>
              <p>System analytics, user management, roles, and suspending accounts.</p>
            </div>
          </div>

          {err ? (
            <div className="dashboard-banner dashboard-banner--danger" role="alert">
              <strong>Error</strong>
              <p>{err}</p>
            </div>
          ) : null}

          {analytics ? (
            <div className="stats" style={{ marginBottom: 22 }}>
              {[
                ['Users', analytics.users_total],
                ['Patients', analytics.users_patient],
                ['Doctors', analytics.users_doctor],
                ['Admins', analytics.users_admin],
                ['Suspended', analytics.users_suspended],
                ['Prescriptions', analytics.prescriptions],
                ['Appointments', analytics.appointments],
                ['Reports', analytics.reports],
                ['Reminders', analytics.reminders],
                ['Open SOS', analytics.emergency_open],
                ['Dose logs', analytics.dose_logs],
              ].map(([t, v]) => (
                <div key={t} className="patient-panel" style={{ padding: 18 }}>
                  <span className="patient-panel__lead">{t}</span>
                  <h3 style={{ marginTop: 8 }}>{v}</h3>
                </div>
              ))}
            </div>
          ) : null}

          <section className="patient-panel" style={{ marginBottom: 22 }}>
            <h2>Users</h2>
            <form
              className="register-form"
              style={{ marginTop: 12 }}
              onSubmit={(e) => {
                e.preventDefault();
                load();
              }}
            >
              <input placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
              <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
                <option value="">All roles</option>
                <option value="patient">patient</option>
                <option value="doctor">doctor</option>
                <option value="admin">admin</option>
              </select>
              <Button type="submit" variant="dark">
                Apply
              </Button>
            </form>
            <div style={{ marginTop: 16, overflowX: 'auto' }}>
              <table className="portal-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Email</th>
                    <th>Name</th>
                    <th>Role</th>
                    <th>Suspended</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td>{u.id}</td>
                      <td>{u.email}</td>
                      <td>{u.full_name}</td>
                      <td>{u.role}</td>
                      <td>{u.is_suspended ? 'yes' : 'no'}</td>
                      <td>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                          <select
                            defaultValue={u.role}
                            onChange={async (e) => {
                              const role = e.target.value;
                              try {
                                await adminSetRole(u.id, role);
                                await load();
                              } catch (ex) {
                                setErr(ex instanceof Error ? ex.message : 'Role update failed');
                              }
                            }}
                          >
                            <option value="patient">patient</option>
                            <option value="doctor">doctor</option>
                            <option value="admin">admin</option>
                          </select>
                          <Button
                            type="button"
                            variant="primary"
                            onClick={async () => {
                              try {
                                await adminSetSuspend(u.id, !u.is_suspended);
                                await load();
                              } catch (ex) {
                                setErr(ex instanceof Error ? ex.message : 'Suspend failed');
                              }
                            }}
                          >
                            {u.is_suspended ? 'Unsuspend' : 'Suspend'}
                          </Button>
                          <Button
                            type="button"
                            variant="dark"
                            onClick={async () => {
                              if (
                                !window.confirm(
                                  `Permanently delete user ${u.id} (${u.email})? This removes related portal rows.`,
                                )
                              ) {
                                return;
                              }
                              try {
                                await adminDeleteUser(u.id);
                                await load();
                              } catch (ex) {
                                setErr(ex instanceof Error ? ex.message : 'Delete failed');
                              }
                            }}
                          >
                            Delete
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </main>
      <style>{`
        .portal-table { width: 100%; border-collapse: collapse; font-size: 14px; }
        .portal-table th, .portal-table td { border: 1px solid var(--color-border); padding: 8px 10px; text-align: left; vertical-align: top; }
        .portal-table th { background: var(--color-bg-muted); color: var(--color-header); }
      `}</style>
    </div>
  );
}
