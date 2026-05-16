import { NavLink } from 'react-router-dom';
import './SiteNav.css';

const links = [
  { to: '/home', label: 'Home' },
  { to: '/routine', label: 'Routine' },
  { to: '/about', label: 'About' },
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/login', label: 'Login / Register' },
  { to: '/our-dr', label: 'Our Dr' },
];

export default function SiteNav({ variant = 'default' }) {
  return (
    <nav
      className={`site-nav site-nav--${variant}`}
      aria-label="Main"
    >
      {links.map(({ to, label }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) =>
            `site-nav__link${isActive ? ' site-nav__link--active' : ''}`
          }
        >
          {label}
        </NavLink>
      ))}
    </nav>
  );
}
