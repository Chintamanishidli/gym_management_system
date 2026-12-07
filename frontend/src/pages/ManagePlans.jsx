import { useEffect, useState } from 'react';
import { apiFetch } from '../api/session';
import './ManagePlans.css';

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
  const [currentPlans, setCurrentPlans] = useState(null);
const [subscriptionError, setSubscriptionError] = useState('');
const [subscriptionRefresh, setSubscriptionRefresh] = useState(0);
const [directoryLoaded, setDirectoryLoaded] = useState(false);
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
        setDirectoryLoaded(true);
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
  useEffect(() => {
  let active = true;

  request('/api/member-plans/current')
    .then(data => {
      if (!active) return;
      setCurrentPlans(Object.values(data));
      setSubscriptionError('');
    })
    .catch(error => {
      if (active) setSubscriptionError(error.message);
    });

  return () => { active = false; };
}, [subscriptionRefresh]);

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
        setSubscriptionRefresh(value => value + 1);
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
    <section className="plans-page">
  <h2 className="plans-title">Membership plans</h2>

  <dl className="plans-totals">
    <div>
      <dt>Available plans</dt>
      <dd>{directoryLoaded ? plans.length : '…'}</dd>
    </div>
    <div>
      <dt>Registered members</dt>
      <dd>{directoryLoaded ? members.length : '…'}</dd>
    </div>
    <div>
      <dt>Active subscribers</dt>
      <dd>{subscriptionError ? '—' : (currentPlans?.length ?? '…')}</dd>
    </div>
  </dl>

  <section className="plans-breakdown" aria-labelledby="plans-breakdown-title">
    <h3 id="plans-breakdown-title">Members by plan</h3>

    {subscriptionError ? (
      <p role="alert">{subscriptionError}</p>
    ) : !directoryLoaded || currentPlans === null ? (
      <p role="status">Loading plans…</p>
    ) : (
      <table>
        <thead>
          <tr>
            <th scope="col">Membership plan</th>
            <th scope="col">Active members</th>
          </tr>
        </thead>
        <tbody>
          {plans.map(option => {
            const count = currentPlans.filter(
              term => Number(term.duration_months) === Number(option.duration_months)
            ).length;

            return (
              <tr key={option.id}>
                <td>{option.name}</td>
                <td>
                  <span className={count > 0 ? 'plans-count has-members' : 'plans-count'}>
                    {count}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    )}
  </section>
    </section>
  );
}