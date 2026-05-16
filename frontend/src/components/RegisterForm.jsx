import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Button from './Button.jsx';
import { postRegister } from '../api/authApi.js';
import { saveAuth } from '../auth/session.js';
import { defaultPathForRole } from '../auth/rolePaths.js';
import './RegisterForm.css';

export default function RegisterForm() {
  const navigate = useNavigate();
  const [accountType, setAccountType] = useState('patient');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (password !== passwordConfirm) {
      setError('Passwords do not match.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setLoading(true);
    try {
      const data = await postRegister({
        email: email.trim(),
        password,
        full_name: fullName.trim(),
        phone: phone.trim(),
        role: accountType,
      });
      saveAuth(data);
      navigate(defaultPathForRole(data.user?.role), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="register-form-wrap">
      <h1>Create Account</h1>
      {error ? <p className="register-form__error">{error}</p> : null}
      <form className="register-form" onSubmit={handleSubmit}>
        <label className="register-form__label" htmlFor="register-account-type">
          You are registering as
        </label>
        <select
          id="register-account-type"
          name="accountType"
          className="register-form__select"
          value={accountType}
          onChange={(ev) => setAccountType(ev.target.value)}
          required
        >
          <option value="patient">Patient</option>
          <option value="doctor">Doctor</option>
        </select>
        <input
          type="text"
          name="fullName"
          placeholder="Full Name"
          value={fullName}
          onChange={(ev) => setFullName(ev.target.value)}
          autoComplete="name"
          required
        />
        <input
          type="email"
          name="email"
          placeholder="Email Address"
          value={email}
          onChange={(ev) => setEmail(ev.target.value)}
          autoComplete="email"
          required
        />
        <input
          type="tel"
          name="phone"
          placeholder="Mobile Number"
          value={phone}
          onChange={(ev) => setPhone(ev.target.value)}
          autoComplete="tel"
          required
        />
        <input
          type="password"
          name="password"
          placeholder="Create Password (min 8 characters)"
          value={password}
          onChange={(ev) => setPassword(ev.target.value)}
          autoComplete="new-password"
          required
        />
        <input
          type="password"
          name="passwordConfirm"
          placeholder="Confirm Password"
          value={passwordConfirm}
          onChange={(ev) => setPasswordConfirm(ev.target.value)}
          autoComplete="new-password"
          required
        />
        <div className="register-form__submit-wrap">
          <Button type="submit" variant="dark" disabled={loading}>
            {loading ? 'Please wait…' : 'Register Now'}
          </Button>
        </div>
      </form>
      <div className="register-form-wrap__login-link">
        Already have an account? <Link to="/login">Login here</Link>
      </div>
    </div>
  );
}
