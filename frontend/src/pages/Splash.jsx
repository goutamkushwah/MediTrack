import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { BRAND } from '../brand.js';
import logo from '../../assets/logo.png';
import '../styles/splash.css';

export default function Splash() {
  const navigate = useNavigate();

  useEffect(() => {
    const id = window.setTimeout(() => {
      navigate('/home', { replace: true });
    }, 3000);
    return () => window.clearTimeout(id);
  }, [navigate]);

  return (
    <div className="splash-page">
      <div className="splash-screen">
        <div className="bg-glow glow1" aria-hidden />
        <div className="bg-glow glow2" aria-hidden />
        <div className="plus plus1" aria-hidden>
          +
        </div>
        <div className="plus plus2" aria-hidden>
          +
        </div>
        <div className="plus plus3" aria-hidden>
          +
        </div>
        <div className="wave" aria-hidden />
        <div className="splash-content">
          <div className="logo-box">
            <img src={logo} alt={`${BRAND} logo`} className="splash-logo" />
          </div>
          <h1>{BRAND}</h1>
          <p>Smart Medicine Alert</p>
          <div className="loader-text">Loading...</div>
          <div className="loader">
            <div className="loader-fill" />
          </div>
        </div>
      </div>
    </div>
  );
}
