import { useEffect, useState } from "react";
import { apiFetch } from "../api/session";
import "./AddMember.css";

const emptyForm = {
  name: "",
  phone: "",
  email: "",
};

async function readApiError(response) {
  const data = await response.json().catch(() => null);
  const validationError = Object.values(data?.errors ?? {}).flat()[0];

  return (
    validationError || data?.message || `Request failed (${response.status}).`
  );
}

export default function AddMember({ canDelete = false }) {
  const [members, setMembers] = useState([]);
  const [arrivals, setArrivals] = useState({});
  const [plansByMember, setPlansByMember] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadCount, setReloadCount] = useState(0);

  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");

  const [searchInput, setSearchInput] = useState("");
  const [submittedSearch, setSubmittedSearch] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadMembers() {
      setLoading(true);
      setLoadError("");

      try {
        const options = { signal: controller.signal };

        const [membersResponse, attendanceResponse, plansResponse] =
          await Promise.all([
            apiFetch("/api/members", options),
            apiFetch("/api/checkins/today", options),
            apiFetch("/api/member-plans/current", options),
          ]);

        for (const response of [
          membersResponse,
          attendanceResponse,
          plansResponse,
        ]) {
          if (!response.ok) {
            throw new Error(await readApiError(response));
          }
        }

        for (const response of [membersResponse, attendanceResponse]) {
          if (!response.ok) {
            throw new Error(await readApiError(response));
          }
        }

        const list = await membersResponse.json();
        const todayArrivals = await attendanceResponse.json();
        const currentPlans = await plansResponse.json();

        if (!Array.isArray(list)) {
          throw new Error("The members API returned an unexpected response.");
        }

        if (!controller.signal.aborted) {
          setMembers(list);
          setArrivals(todayArrivals);
          setPlansByMember(currentPlans);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setLoadError(error.message || "Could not load members.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadMembers();
    return () => controller.abort();
  }, [reloadCount]);

  async function checkInMember(member) {
    if (busy) return;

    setBusy(true);
    setMessage("");
    setActionError("");

    try {
      const response = await apiFetch(`/api/members/${member.id}/checkin`, {
        method: "POST",
      });

      if (!response.ok) {
        throw new Error(await readApiError(response));
      }

      const data = await response.json();

      setArrivals((current) => ({
        ...current,
        [member.id]: data.checked_in_at,
      }));

      setMessage(`${member.name}: ${data.message}`);
    } catch (error) {
      setActionError(
        error.message || "Could not record attendance. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  function formatArrival(timestamp) {
    const [hour, minute] = timestamp.slice(11, 16).split(":");
    const hours = Number(hour);
    return `${hours % 12 || 12}:${minute} ${hours >= 12 ? "PM" : "AM"}`;
  }

  function handleSearchChange(event) {
    const value = event.target.value;
    setSearchInput(value);

    // Ctrl+A followed by Backspace immediately restores every row.
    if (!value.trim()) {
      setSubmittedSearch("");
    }
  }

  function handleSearchSubmit(event) {
    event.preventDefault();
    setSubmittedSearch(searchInput.trim().toLowerCase());
  }

  const filteredMembers = members.filter((member) => {
    const name = String(member.name ?? "").toLowerCase();
    const phone = String(member.phone ?? "");

    return name.includes(submittedSearch) || phone.includes(submittedSearch);
  });

  function handleFieldChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
  }

  function startEditing(member) {
    setEditingId(member.id);
    setForm({
      name: member.name ?? "",
      phone: member.phone ?? "",
      email: member.email ?? "",
    });
    setActionError("");
    setMessage("");
    document.getElementById("member-name")?.focus();
  }

  async function handleSave(event) {
    event.preventDefault();
    if (busy) return;

    const isEditing = editingId !== null;
    setBusy(true);
    setMessage("");
    setActionError("");

    try {
      const response = await apiFetch(
        isEditing ? `/api/members/${editingId}` : "/api/members",
        {
          method: isEditing ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: form.name.trim(),
            phone: form.phone.trim(),
            email: form.email.trim() || null,
          }),
        },
      );

      if (!response.ok) {
        throw new Error(await readApiError(response));
      }

      const savedMember = await response.json();

      setMembers((current) =>
        isEditing
          ? current.map((member) =>
              member.id === editingId ? { ...member, ...savedMember } : member,
            )
          : [...current, savedMember],
      );

      setMessage(
        isEditing
          ? `Updated ${savedMember.name}.`
          : `Saved ${savedMember.name}. Member ID: ${savedMember.id}.`,
      );

      resetForm();
    } catch (error) {
      setActionError(error.message || "Could not save the member.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteMember(member) {
    if (!canDelete || busy) return;
    if (!window.confirm(`Delete ${member.name} from the member list?`)) return;

    setBusy(true);
    setMessage("");
    setActionError("");

    try {
      const response = await apiFetch(`/api/members/${member.id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error(await readApiError(response));
      }

      setMembers((current) => current.filter((item) => item.id !== member.id));

      if (editingId === member.id) resetForm();

      setMessage(`Deleted ${member.name}.`);
    } catch (error) {
      setActionError(error.message || "Could not delete the member.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="gym-members">
      <form className="gm-search" role="search" onSubmit={handleSearchSubmit}>
        <label htmlFor="member-search">Search members</label>
        <input
          id="member-search"
          type="search"
          placeholder="Search by name or phone number"
          value={searchInput}
          onChange={handleSearchChange}
        />
      </form>

      <form className="gm-registration" onSubmit={handleSave}>
        <h1>
          {editingId === null ? "Add member" : `Edit member #${editingId}`}
        </h1>

        <fieldset className="gm-fields" disabled={busy}>
          <label htmlFor="member-name">
            <span>Name</span>
            <input
              id="member-name"
              name="name"
              type="text"
              autoComplete="name"
              placeholder="Full name"
              maxLength={255}
              value={form.name}
              onChange={handleFieldChange}
              required
            />
          </label>

          <label htmlFor="member-phone">
            <span>Phone number</span>
            <input
              id="member-phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              placeholder="Mobile number"
              maxLength={20}
              value={form.phone}
              onChange={handleFieldChange}
              required
            />
          </label>

          <label htmlFor="member-email">
            <span>
              Email ID <small>(optional)</small>
            </span>
            <input
              id="member-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="name@example.com"
              maxLength={255}
              value={form.email}
              onChange={handleFieldChange}
            />
          </label>

          <div className="gm-form-actions">
            <button className="gm-save" type="submit">
              {editingId === null ? "Save member" : "Save changes"}
            </button>

            {editingId !== null && (
              <button type="button" className="gm-cancel" onClick={resetForm}>
                Cancel
              </button>
            )}
          </div>
        </fieldset>
      </form>

      {message && (
        <p className="gm-feedback" role="status">
          {message}
        </p>
      )}
      {actionError && (
        <p className="gm-error" role="alert">
          {actionError}
        </p>
      )}

      <section className="gm-directory" aria-labelledby="members-heading">
        <h2 id="members-heading">Registered members</h2>

        {loading && <p role="status">Loading members…</p>}

        {loadError && (
          <div role="alert" className="gm-error">
            <p>{loadError}</p>
            <button type="button" onClick={() => setReloadCount((n) => n + 1)}>
              Try again
            </button>
          </div>
        )}

        {!loading &&
          !loadError &&
          (filteredMembers.length === 0 ? (
            <p role="status">
              {submittedSearch
                ? `No members found for “${submittedSearch}”.`
                : "No members registered yet."}
            </p>
          ) : (
            <div className="gm-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th scope="col">ID</th>
                    <th scope="col">Member name</th>
                    <th scope="col">Phone number</th>
                    <th scope="col">Email ID</th>
                    <th scope="col">Membership plan</th>
                    <th scope="col">Duration</th>
                    <th scope="col">Payment</th>
                    <th scope="col">Attendance today</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMembers.map((member) => (
                    <tr key={member.id}>
                      <td>{member.id}</td>
                      <td>{member.name}</td>
                      <td>{member.phone}</td>
                      <td>{member.email || "—"}</td>
                      <td>{plansByMember[member.id]?.plan_name || 'No active plan'}</td>

<td>
  {plansByMember[member.id]
    ? `${plansByMember[member.id].duration_months} ${
        Number(plansByMember[member.id].duration_months) === 1
          ? 'month'
          : 'months'
      }`
    : '—'}
</td>

<td>
  {plansByMember[member.id]
    ? ({
        paid: 'Paid',
        due: 'Due',
        pending: 'Pending',
      }[plansByMember[member.id].payment_status] ?? 'Unverified')
    : '—'}
</td>
                      <td>
                        {arrivals[member.id] ? (
                          <span className="gm-present">
                            <span
                              className="gm-present-dot"
                              aria-hidden="true"
                            />
                            Present · {formatArrival(arrivals[member.id])}
                          </span>
                        ) : (
                          <button
                            type="button"
                            className="gm-checkin"
                            disabled={busy}
                            aria-label={`Check in ${member.name}`}
                            onClick={() => checkInMember(member)}
                          >
                            Check in
                          </button>
                        )}
                      </td>
                      <td>
                        <div className="gm-row-actions">
                          <button
                            type="button"
                            className="gm-edit"
                            disabled={busy}
                            onClick={() => startEditing(member)}
                          >
                            Edit
                          </button>

                          {canDelete && (
                            <button
                              type="button"
                              className="gm-delete"
                              disabled={busy}
                              onClick={() => deleteMember(member)}
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
      </section>
    </main>
  );
}
