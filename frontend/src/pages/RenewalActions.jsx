import { useState } from 'react';


export default function RenewalActions({ member, isOwner, apiFetch, onSaved }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const renewals = member.renewals ?? [];
  const pending = renewals.some(item => item.status === 'pending');
  const base = `/api/members/${member.id}/renewal-requests`;

  async function submit(url, body = {}) {
    setBusy(true);
    setError('');

    try {
      const response = await apiFetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(Object.values(data.errors ?? {}).flat()[0] ?? data.message);
      }

      onSaved();
    } catch (err) {
      setError(err.message || 'Could not save the renewal.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {member.latest_term_id && !pending && (
        <button
          type="button"
          disabled={busy}
          onClick={() => submit(base, { previous_term_id: member.latest_term_id })}
        >
          Request renewal
        </button>
      )}

      {renewals.map(item => (
        <div key={item.id}>
          <strong>
            {item.status === 'pending' ? 'Awaiting owner approval' : 'Approved'}
          </strong>

          {item.renewal_starts_on && <div>Renewal starts {item.renewal_starts_on}</div>}

          <div>
            ₹{item.amount} · {item.payment_status === 'paid' ? 'Paid' : 'Payment pending'}
          </div>

          {item.payment_status === 'paid' && (
            <small>
              {item.payment_method} · Ref {item.payment_reference} · Recorded {item.paid_at}
            </small>
          )}

          {isOwner && item.status === 'pending' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => submit(`${base}/${item.id}/approve`)}
            >
              Approve renewal
            </button>
          )}

          {isOwner && item.status === 'approved' && item.payment_status === 'pending' && (
            <form onSubmit={event => {
              event.preventDefault();
              const fields = new FormData(event.currentTarget);
              submit(`${base}/${item.id}/payment`, Object.fromEntries(fields));
            }}>
              <label>
                Payment method
                <select name="payment_method" required defaultValue="">
                  <option value="" disabled>Select method</option>
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="card">Card</option>
                </select>
              </label>
              <label>
                Receipt or transaction reference
                <input name="payment_reference" maxLength={120} required />
              </label>
              <button disabled={busy}>Record verified payment</button>
            </form>
          )}
        </div>
      ))}

      {error && <p role="alert">{error}</p>}
    </div>
  );
}