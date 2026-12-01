import { useState } from 'react';
import { apiFetch } from '../api/session';

export default function CreateStaff() {
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));

    setSaving(true);
    setMessage('');

    try {
      const response = await apiFetch('/api/staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fields),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        const errors = Object.values(data.errors ?? {}).flat();
        setMessage(errors.join(' ') || data.message ||
          `Could not create staff account (HTTP ${response.status}).`);
        return;
      }

      form.reset();
      setMessage('Staff account created. They can now sign in.');
    } catch {
      setMessage('Could not reach Laravel. Check that the backend is running.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section>
      <h2>Create Staff Account</h2>

      <form onSubmit={handleSubmit}
        style={{ display: 'grid', gap: '0.75rem', maxWidth: 360, margin: '1rem auto' }}>
        <label>Full name <input name="name" required /></label>
        <label>Email address <input name="email" type="email" required /></label>
        <label>Phone number <input name="phone" type="tel" maxLength={25} required /></label>
        <label>
          Password
          <input name="password" type="password" autoComplete="new-password"
            minLength={8} maxLength={72} required />
        </label>
        <small>Use 8 to 72 characters for the password.</small>
        <button type="submit" disabled={saving}>
          {saving ? 'Creating…' : 'Create staff account'}
        </button>
        <p role="status">{message}</p>
      </form>
    </section>
  );
}