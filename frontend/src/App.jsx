import { useEffect, useState } from 'react';
import AddMember from './AddMember';
import CreateStaff from './pages/CreateStaff';
import { apiFetch } from './api/session';



export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [serverError, setServerError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    // This also lets Laravel set the cookie needed for form submissions.
    apiFetch('/api/session', { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!controller.signal.aborted) setUser(data.user);
      })
      .catch(() => {
        if (!controller.signal.aborted) setServerError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    function onSessionExpired() {
      window.location.reload();
    }

    window.addEventListener('gym-session-expired', onSessionExpired);
    return () => {
      controller.abort();
      window.removeEventListener('gym-session-expired', onSessionExpired);
    };
  }, []);

  async function handleLogin(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true);
    setMessage('');

    try {
      const response = await apiFetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: fields.get('email').trim(),
          password: fields.get('password'),
        }),
      });

      if (response.status === 429) {
        setMessage('Too many attempts. Please wait one minute and try again.');
        return;
      }

      const data = await response.json();
      if (!response.ok) {
        setMessage(Object.values(data.errors ?? {}).flat()[0] ?? 'Sign-in failed.');
        return;
      }

      form.reset();
      setUser(data.user);
    } catch {
      setMessage('Could not reach Laravel. Check that the backend is running.');
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    setBusy(true);
    setMessage('');
    try {
      const response = await apiFetch('/api/logout', { method: 'POST' });
      if (!response.ok) throw new Error();
      setUser(null);
    } catch {
      setMessage('Sign-out failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p>Opening gym…</p>;

  if (serverError) {
    return (
      <main>
        <p>Could not connect to the gym server.</p>
        <button onClick={() => window.location.reload()}>Try again</button>
      </main>
    );
  }

  if (user) {
  return (
    <>
      <header>
        <p>Signed in as <strong>{user.name}</strong> ({user.role})</p>
        <button onClick={handleLogout} disabled={busy}>Sign out</button>
        {message && <p role="alert">{message}</p>}
      </header>

      {user.role === 'owner' && <CreateStaff />}
      <AddMember canDelete={user.role === 'owner'} />
    </>
  );
}

  return (
    <main style={{ maxWidth: 360, margin: '4rem auto', padding: '1rem' }}>
      <h1>Gym Login</h1>
      <p>Sign in with your owner or staff account.</p>

      <form
        onSubmit={handleLogin}
        style={{ display: 'grid', gap: '0.75rem', marginTop: '1rem', textAlign: 'left' }}
      >
        <label htmlFor="email">Email address</label>
        <input id="email" name="email" type="email" autoComplete="username" required />

        <label htmlFor="password">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />

        <button type="submit" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        {message && <p role="alert">{message}</p>}
      </form>
    </main>
  );
}