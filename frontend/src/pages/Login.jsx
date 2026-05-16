import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar.jsx';
import Button from '../components/Button.jsx';
import { postLogin } from '../api/authApi.js';
import { saveAuth } from '../auth/session.js';
import { defaultPathForRole } from '../auth/rolePaths.js';
import '../components/RegisterForm.css';
import '../styles/login.css';

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await postLogin({
        email: email.trim(),
        password,
      });
      saveAuth(data);
      navigate(defaultPathForRole(data.user?.role), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <Navbar />
      <div className="login-page__main">
        <p className="login-page__back">
          <Link to="/home">← Back to home</Link>
        </p>
        <div className="register-form-wrap login-page__form-card">
          <h1>Login</h1>
          {error ? <p className="register-form__error">{error}</p> : null}
          <form className="register-form" onSubmit={handleSubmit}>
            <input
              type="email"
              name="email"
              placeholder="Email address"
              value={email}
              onChange={(ev) => setEmail(ev.target.value)}
              autoComplete="username"
              required
            />
            <input
              type="password"
              name="password"
              placeholder="Password"
              value={password}
              onChange={(ev) => setPassword(ev.target.value)}
              autoComplete="current-password"
              required
            />
            <Button type="submit" variant="primary" disabled={loading}>
              {loading ? 'Please wait…' : 'Login'}
            </Button>
          </form>
          <div className="register-form-wrap__login-link">
            Don&apos;t have an account? <Link to="/register">Register here</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
