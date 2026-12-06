import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../api/session';
import CreateStaff from './CreateStaff';
import './StaffAccounts.css';

const indiaTime = new Intl.DateTimeFormat('en-IN', {
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
  timeZone: 'Asia/Kolkata',
});

function displayTime(timestamp) {
  if (timestamp == null) return '—';
  return indiaTime.format(new Date(Number(timestamp) * 1000));
}

export default function StaffAccounts() {    
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);

  const refresh = useCallback(() => {
    setVersion(current => current + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function loadStaff() {
      setLoading(true);
      setError('');

      try {
        const response = await apiFetch('/api/staff', {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(
            response.status === 403
              ? 'Only the owner can view staff accounts.'
              : `Could not load staff accounts (HTTP ${response.status}).`
          );
        }

        const result = await response.json();

        if (!controller.signal.aborted) {
          setData(result);
        }
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadStaff();
    return () => controller.abort();
  }, [version]);

  return (
    <main className="staff-page">
      <header className="staff-heading">
        <div>
          <h1>Staff accounts</h1>
          <p>Manage your gym team and view today’s attendance.</p>
        </div>

        <div className="staff-total">
          <span>Total staff</span>
          <strong>{data?.total ?? '—'}</strong>
        </div>
      </header>

      <section className="staff-card" aria-labelledby="staff-list-title">
        <div className="staff-card-heading">
          <div>
            <h2 id="staff-list-title">Gym staff</h2>
            <p>Today’s attendance · India time</p>
          </div>

          <button
            type="button"
            className="staff-refresh"
            onClick={refresh}
            disabled={loading}
          >
            {loading ? 'Loading…' : 'Refresh'}
          </button>
        </div>

        {error && <p role="alert" className="staff-error">{error}</p>}

        {data?.staff.length === 0 && (
          <p>No staff accounts yet. Create your first account below.</p>
        )}

        {data?.staff.length > 0 && (
          <div className="staff-table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Staff name</th>
                  <th scope="col">Email</th>
                  <th scope="col">First login today</th>
                  <th scope="col">Last sign-out today</th>
                </tr>
              </thead>
              <tbody>
                {data.staff.map(person => (
                  <tr key={person.id}>
                    <th scope="row">{person.name}</th>
                    <td>{person.email}</td>
                    <td>{displayTime(person.first_login_timestamp)}</td>
                    <td>{displayTime(person.last_logout_timestamp)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
       
      </section>

      <section className="staff-card staff-create" aria-label="Create staff account">
        <CreateStaff onCreated={refresh} />
      </section>
    </main>
  );
}