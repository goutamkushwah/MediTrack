import { Link } from 'react-router-dom';
import { getStoredUser } from '../auth/session.js';
import './AccountSessionCard.css';

const roleLabels = {
  patient: 'Patient',
  doctor: 'Doctor',
  admin: 'Administrator',
};

/**
 * @param {{ layout?: 'dashboard' | 'routine' }} props
 */
export default function AccountSessionCard({ layout = 'dashboard' }) {
  const user = getStoredUser();
  const rootClass = `account-session account-session--${layout}`;

  if (!user) {
    return (
      <section className={`${rootClass} account-session--guest`} aria-labelledby="account-session-heading">
        <h2 id="account-session-heading" className="account-session__title">
          Account
        </h2>
        <p className="account-session__guest-text">You are not signed in. Sign in to see your account here.</p>
        <Link to="/login" className="account-session__link">
          Login or register
        </Link>
      </section>
    );
  }

  const roleKey = String(user.role || '').toLowerCase();
  const roleDisplay = roleLabels[roleKey] || user.role || '—';

  return (
    <section className={rootClass} aria-labelledby="account-session-heading">
      <h2 id="account-session-heading" className="account-session__title">
        Your account
      </h2>
      <p className="account-session__hint">From your last login (stored on this device).</p>
      <dl className="account-session__grid">
        <div className="account-session__row">
          <dt>Name</dt>
          <dd>{user.full_name || '—'}</dd>
        </div>
        <div className="account-session__row">
          <dt>Email</dt>
          <dd>{user.email || '—'}</dd>
        </div>
        <div className="account-session__row">
          <dt>Role</dt>
          <dd>{roleDisplay}</dd>
        </div>
        <div className="account-session__row">
          <dt>Account ID</dt>
          <dd>{user.id != null ? String(user.id) : '—'}</dd>
        </div>
      </dl>
    </section>
  );
}
