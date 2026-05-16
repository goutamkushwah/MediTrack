import { BRAND } from '../brand.js';
import './Footer.css';

export default function Footer({ className = '', children }) {
  const year = new Date().getFullYear();
  return (
    <footer className={`app-footer ${className}`.trim()}>
      {children ??
        `© ${year} ${BRAND} · medication adherence support · All rights reserved`}
    </footer>
  );
}
