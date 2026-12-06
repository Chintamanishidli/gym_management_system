import { useEffect, useState } from 'react';
import { apiFetch } from '../api/session';

async function request(url, method = 'GET', body) {
  const options = { method };

  if (body !== undefined) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(body);
  }

  const response = await apiFetch(url, options);
  const data = await response.json();

  if (!response.ok) {
    const validationError = Object.values(data.errors ?? {}).flat()[0];
    throw new Error(validationError ?? data.message ?? 'Request failed.');
  }

  return data;
}

function todayInIndia() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export default function ManagePlans({ isOwner }) {
  const [plans, setPlans] = useState([]);
  const [members, setMembers] = useState([]);
  const [planId, setPlanId] = useState('');
  const [memberId, setMemberId] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [startDate, setStartDate] = useState(todayInIndia);
  const [terms, setTerms] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;

    Promise.all([request('/api/plan-options'), request('/api/members')])
      .then(([options, customers]) => {
        if (!active) return;
        setPlans(options);
        setMembers(customers);
      })
      .catch(error => {
        if (active) setMessage(error.message);
      });

    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!memberId) return;
    let active = true;

    request(`/api/members/${memberId}/plan-terms`)
      .then(history => {
        if (active) setTerms(history);
      })
      .catch(error => {
        if (active) setMessage(error.message);
      });

    return () => { active = false; };
  }, [memberId]);

  const plan = plans.find(item => String(item.id) === planId);
  const latest = terms?.[0];
  const hasEdits = plan && (
    description !== (plan.description ?? '') ||
    price !== String(plan.price ?? '')
  );

  function selectPlan(id) {
    const selected = plans.find(item => String(item.id) === id);
    setPlanId(id);
    setDescription(selected?.description ?? '');
    setPrice(String(selected?.price ?? ''));
    setMessage('');
  }

  function selectMember(id) {
    setMemberId(id);
    setTerms(null);
    setStartDate(todayInIndia());
    setMessage('');
  }

  async function submit(event) {
    event.preventDefault();
    const action = event.nativeEvent.submitter?.value;
    if (!plan || busy || !action) return;

    setBusy(true);
    setMessage('');

    try {
      if (action === 'save-plan') {
        const saved = await request(`/api/plan-options/${plan.id}`, 'PATCH', {
          name: plan.name,
          description,
          price,
        });

        setPlans(current => current.map(item => item.id === saved.id ? saved : item));
        setDescription(saved.description ?? '');
        setPrice(String(saved.price));
        setMessage(`${saved.name} saved at ₹${saved.price}.`);
      } else {
        if (!memberId || terms === null || hasEdits || plan.price == null) return;

        const saved = await request(`/api/members/${memberId}/plan-terms`, 'POST', {
          plan_option_id: plan.id,
          previous_term_id: latest?.id ?? null,
          start_date: latest ? null : startDate,
          expected_price: plan.price,
        });

        setTerms(current => [saved, ...current]);
        setMessage(
          `${latest ? 'Membership renewed' : 'Plan assigned'}. ` +
          `Valid from ${saved.starts_on} through ${saved.valid_through}.`
        );
      }
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <h2>Membership plans</h2>

      <form onSubmit={submit}>
        <fieldset disabled={busy}>
          <legend>Plan and member details</legend>

          <p>
            <label>
              Plan duration<br />
              <select value={planId} onChange={e => selectPlan(e.target.value)} required>
                <option value="">Select a plan</option>
                {plans.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.duration_months === 12 ? '1 Year' :
                      `${item.duration_months} ${item.duration_months === 1 ? 'Month' : 'Months'}`}
                  </option>
                ))}
              </select>
            </label>
          </p>

          <p>
            <label>
              Description<br />
              <textarea
                value={description}
                onChange={e => setDescription(e.target.value)}
                readOnly={!isOwner}
                disabled={!plan}
                maxLength={2000}
                rows={3}
              />
            </label>
          </p>

          <p>
            <label>
              Price (₹)<br />
              <input
                type="number"
                min="0.01"
                max="99999999.99"
                step="0.01"
                value={price}
                onChange={e => setPrice(e.target.value)}
                readOnly={!isOwner}
                disabled={!plan}
                required
              />
            </label>
          </p>

          {isOwner && (
            <button type="submit" value="save-plan" disabled={!plan}>
              Save plan details
            </button>
          )}

          <p>
            <label>
              Member<br />
              <select value={memberId} onChange={e => selectMember(e.target.value)}>
                <option value="">Select a registered member</option>
                {members.map(member => (
                  <option key={member.id} value={member.id}>
                    {member.name} · {member.phone}
                  </option>
                ))}
              </select>
            </label>
          </p>

          {memberId && terms !== null && !latest && (
            <p>
              <label>
                Membership start date<br />
                <input
                  type="date"
                  value={startDate}
                  onChange={e => setStartDate(e.target.value)}
                />
              </label>
            </p>
          )}

          {latest && <p>Latest membership is valid through <strong>{latest.valid_through}</strong>.</p>}
          {hasEdits && <p>Save the plan details before assigning or renewing.</p>}
          {plan && plan.price == null && !hasEdits && <p>The owner needs to set a price.</p>}

          <button
            type="submit"
            value="assign-or-renew"
            disabled={!plan || plan.price == null || !memberId || terms === null ||
              hasEdits || (!latest && !startDate)}
          >
            {latest ? 'Renew plan' : 'Assign plan'}
          </button>
        </fieldset>
      </form>

      <p role="status">{message}</p>

      {memberId && terms !== null && (
        <section>
          <h3>Membership history</h3>
          {terms.length === 0 ? <p>No plan assigned yet.</p> : (
            <table>
              <thead>
                <tr>
                  <th>Plan</th><th>Price</th><th>Start date</th><th>Valid through</th>
                </tr>
              </thead>
              <tbody>
                {terms.map(term => (
                  <tr key={term.id}>
                    <td>{term.plan_name}</td>
                    <td>₹{term.price}</td>
                    <td>{term.starts_on}</td>
                    <td>{term.valid_through}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}
    </section>
  );
}