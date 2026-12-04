import { useState } from 'react';
import { Link } from 'react-router-dom';
import './GymAccess.css';

export default function GymSignIn({ role, busy, message, onLogin }) {
  const [showPassword, setShowPassword] = useState(false);
  const isOwner = role === 'owner';

  return (
    <main className="gym-access">
      <aside className="gym-access-brand">
        <span className="gym-wordmark">Gym Management</span>
        <div className="gym-brand-copy">
          <p>{isOwner ? 'Owner workspace' : 'Staff workspace'}</p>
          <h1>
            {isOwner
              ? 'Your gym at a glance.'
              : 'Welcome to the front desk.'}
          </h1>
        </div>
      </aside>

      <section className="gym-access-panel">
        <div className="gym-access-form-wrap">
          <h2>{isOwner ? 'Owner sign in' : 'Staff sign in'}</h2>

          <p className="gym-access-description">
            {isOwner
              ? 'Sign in to manage your gym, staff, and payments.'
              : 'Use the account your gym owner created for you.'}
          </p>
<form onSubmit={event => onLogin(event, role)}>
            <label htmlFor="gym-login-email">Email address</label>
            <input
              id="gym-login-email"
              name="email"
              type="email"
              autoComplete="username"
              required
            />

            <label htmlFor="gym-login-password">Password</label>
            <div className="gym-password-field">
              <input
                id="gym-login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                aria-pressed={showPassword}
                onClick={() => setShowPassword(value => !value)}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>

            {message && <p className="gym-access-error" role="alert">{message}</p>}

            <button className="gym-access-submit" type="submit" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          {isOwner && (
            <p className="gym-access-note">
              New owner? Open your private invitation to create your account.
            </p>
          )}

          <Link className="gym-access-switch" to={isOwner ? '/staff/login' : '/owner/login'}>
            {isOwner ? 'Go to staff sign in' : 'Go to owner sign in'}
          </Link>
        </div>
      </section>
    </main>
  );
}