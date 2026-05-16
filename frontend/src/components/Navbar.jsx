import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  MdOutlineDarkMode,
  MdOutlineLightMode,
  MdMenu,
  MdClose,
} from 'react-icons/md';
import { useTheme } from '../context/ThemeContext.jsx';
import { BRAND } from '../brand.js';
import { clearAuth, getStoredUser } from '../auth/session.js';
import { alertsUnreadCount } from '../api/alertsApi.js';
import logo from '../../assets/logo.png';
import './Navbar.css';

function navLinksForRole(role) {
  const links = [
    { to: '/home', label: 'Home' },
    { to: '/routine', label: 'Routine' },
    { to: '/about', label: 'About' },
    { to: '/dashboard', label: 'Dashboard' },
  ];
  if (role === 'patient') {
    links.push({ to: '/health', label: 'Health AI' });
  }
  if (role !== 'doctor') {
    links.push({ to: '/our-dr', label: 'Our Dr' });
  }
  return links;
}

export default function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const hideAuthNav =
    location.pathname === '/login' || location.pathname === '/register';
  const [menuOpen, setMenuOpen] = useState(false);
  const sessionUser = getStoredUser();
  const role = String(sessionUser?.role || '').toLowerCase();
  const navLinks = navLinksForRole(role);
  const showAlertsLink = sessionUser && ['patient', 'doctor', 'admin'].includes(role);
  const [alertUnread, setAlertUnread] = useState(0);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!showAlertsLink) {
      setAlertUnread(0);
      return undefined;
    }
    let cancelled = false;
    const tick = async () => {
      try {
        const data = await alertsUnreadCount();
        if (!cancelled && data && typeof data.count === 'number') {
          setAlertUnread(data.count);
        }
      } catch {
        if (!cancelled) setAlertUnread(0);
      }
    };
    tick();
    const id = setInterval(tick, 45000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [showAlertsLink, location.pathname]);

  function handleLogout() {
    clearAuth();
    setMenuOpen(false);
    navigate('/home', { replace: true });
  }

  return (
    <nav className="navbar" aria-label="Primary">
      <Link to="/home" className="navbar__brand" aria-label={`${BRAND} home`}>
        <img src={logo} alt={`${BRAND} logo`} className="navbar__brand-logo" width={40} height={40} />
        <span className="navbar__brand-name">{BRAND}</span>
      </Link>

      <div className="navbar__mobile-trailing">
        {!hideAuthNav && !sessionUser ? (
          <div className="navbar__quick-auth" aria-label="Account">
            <NavLink
              to="/login"
              className={({ isActive }) =>
                `navbar__quick-auth-link${isActive ? ' navbar__quick-auth-link--active' : ''}`
              }
            >
              Login
            </NavLink>
            <NavLink
              to="/register"
              className={({ isActive }) =>
                `navbar__quick-auth-link navbar__quick-auth-link--register${isActive ? ' navbar__quick-auth-link--active' : ''}`
              }
            >
              Register
            </NavLink>
          </div>
        ) : null}
        <button
          type="button"
          className="navbar__menu-toggle"
          onClick={() => setMenuOpen((open) => !open)}
          aria-expanded={menuOpen}
          aria-controls="navbar-panel"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
        >
          {menuOpen ? <MdClose aria-hidden size={26} /> : <MdMenu aria-hidden size={26} />}
        </button>
      </div>

      <div
        id="navbar-panel"
        className={`navbar__panel${menuOpen ? ' navbar__panel--open' : ''}`}
      >
        <div className="navbar__links">
          {navLinks.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `navbar__link${isActive ? ' navbar__link--active' : ''}`
              }
            >
              {label}
            </NavLink>
          ))}
          {showAlertsLink ? (
            <NavLink
              to="/alerts"
              className={({ isActive }) =>
                `navbar__link navbar__link--alerts${isActive ? ' navbar__link--active' : ''}`
              }
            >
              Alerts
              {alertUnread > 0 ? (
                <span className="navbar__alert-badge" aria-label={`${alertUnread} unread alerts`}>
                  {alertUnread > 99 ? '99+' : alertUnread}
                </span>
              ) : null}
            </NavLink>
          ) : null}
          {sessionUser && String(sessionUser.role || '').toLowerCase() === 'patient' ? (
            <NavLink
              to="/my-care"
              className={({ isActive }) =>
                `navbar__link${isActive ? ' navbar__link--active' : ''}`
              }
            >
              My care
            </NavLink>
          ) : null}
          {sessionUser && String(sessionUser.role || '').toLowerCase() === 'doctor' ? (
            <NavLink
              to="/doctor"
              className={({ isActive }) =>
                `navbar__link${isActive ? ' navbar__link--active' : ''}`
              }
            >
              Doctor workspace
            </NavLink>
          ) : null}
          {sessionUser && String(sessionUser.role || '').toLowerCase() === 'admin' ? (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `navbar__link${isActive ? ' navbar__link--active' : ''}`
              }
            >
              Admin
            </NavLink>
          ) : null}
          {sessionUser ? (
            <>
              <Link
                to="/dashboard"
                className="navbar__session-user"
                title={sessionUser.email}
              >
                {sessionUser.full_name}
              </Link>
              <button
                type="button"
                className="navbar__logout"
                onClick={handleLogout}
              >
                Log out
              </button>
            </>
          ) : null}
          <button
            type="button"
            className="navbar__theme-toggle"
            onClick={toggleTheme}
            aria-label={
              theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
            }
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          >
            {theme === 'dark' ? (
              <MdOutlineLightMode aria-hidden size={22} />
            ) : (
              <MdOutlineDarkMode aria-hidden size={22} />
            )}
          </button>
          {!hideAuthNav && !sessionUser ? (
            <div className="navbar__auth-row">
              <NavLink
                to="/login"
                className={({ isActive }) =>
                  `navbar__auth${isActive ? ' navbar__auth--active' : ''}`
                }
              >
                Login
              </NavLink>
              <NavLink
                to="/register"
                className={({ isActive }) =>
                  `navbar__auth navbar__auth--register${isActive ? ' navbar__auth--active' : ''}`
                }
              >
                Register
              </NavLink>
            </div>
          ) : null}
        </div>
      </div>

      {menuOpen ? (
        <button
          type="button"
          className="navbar__backdrop"
          aria-label="Close menu"
          onClick={() => setMenuOpen(false)}
        />
      ) : null}
    </nav>
  );
}
