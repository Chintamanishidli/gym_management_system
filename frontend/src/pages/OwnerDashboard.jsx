import { useEffect, useState } from "react";
import { apiFetch } from "../api/session";
import "./OwnerDashboard.css";

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

const dateFormat = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});

const timeFormat = new Intl.DateTimeFormat("en-IN", {
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});

function money(value) {
  return value == null ? "—" : currency.format(value);
}

function formatTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : timeFormat.format(date);
}

function StatCard({ label, value, detail, color }) {
  return (
    <article className={`gym-stat gym-stat--${color}`}>
      <h2>{label}</h2>
      <strong>{value ?? "—"}</strong>
      <span>{detail}</span>
    </article>
  );
}

function DataTable({ columns, rows, emptyText }) {
  if (!Array.isArray(rows)) {
    return <p className="gym-empty">Data unavailable.</p>;
  }

  if (rows.length === 0) {
    return <p className="gym-empty">{emptyText}</p>;
  }

  return (
    <div className="gym-table-scroll">
      <table>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} scope="col">
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              {columns.map((column) => (
                <td key={column.key}>
                  {column.format
                    ? column.format(row[column.key])
                    : (row[column.key] ?? "—")}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const attendanceColumns = [
  { key: "name", label: "Name" },
  { key: "first_seen_at", label: "First visit today", format: formatTime },
];

const paymentColumns = [
  { key: "member_name", label: "Member" },
  { key: "payment_method", label: "Method" },
  { key: "amount", label: "Received", format: money },
];

const dueColumns = [
  { key: "member_name", label: "Member" },
  { key: "plan_name", label: "Plan" },
  { key: "balance_due", label: "Due", format: money },
];

export default function OwnerDashboard({ onNavigate }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const [attendanceView, setAttendanceView] = useState("members");

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError("");

      try {
        const response = await apiFetch("/api/owner/dashboard", {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(
            response.status === 403
              ? "Sign in with an owner account to view the dashboard."
              : "Could not load dashboard data. Check the Laravel dashboard route.",
          );
        }

        const result = await response.json();
        if (!controller.signal.aborted) setData(result);
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err.message || "Could not load dashboard data.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    load();
    return () => controller.abort();
  }, [refresh]);

  const summary = data?.summary ?? {};
  const showMembers = attendanceView === "members";

  const [todayCheckins, setTodayCheckins] = useState(null);
const [checkinsError, setCheckinsError] = useState(false);

useEffect(() => {
  const controller = new AbortController();

  async function loadCheckins() {
    try {
      const response = await apiFetch('/api/checkins/today', {
        signal: controller.signal,
      });

      if (!response.ok) throw new Error('Could not load check-ins');

      const arrivals = await response.json();

      if (!controller.signal.aborted) {
        setTodayCheckins(Object.keys(arrivals).length);
        setCheckinsError(false);
      }
    } catch {
      if (!controller.signal.aborted) setCheckinsError(true);
    }
  }

  loadCheckins();
  window.addEventListener('focus', loadCheckins);

  return () => {
    controller.abort();
    window.removeEventListener('focus', loadCheckins);
  };
}, []);

const checkinsDisplay = checkinsError
  ? 'Unavailable'
  : (todayCheckins ?? '…');

  return (
    <main className="gym-dashboard">
      <header className="gym-nav">
        <a
          href="#dashboard"
          className="gym-brand"
          onClick={(event) => {
            event.preventDefault();
            onNavigate("dashboard");
          }}
        >
          Gym Management
        </a>

        <nav aria-label="Owner navigation">
          <button onClick={() => onNavigate("staff")}>Staff account</button>
          <button onClick={() => onNavigate("members")}>Add member</button>
          <button onClick={() => onNavigate("payments")}>
            Payment details
          </button>
        </nav>
      </header>

      <div className="gym-content">
        <div className="gym-heading">
          <div>
            <p className="gym-date">{dateFormat.format(new Date())}</p>
            <h1>Dashboard</h1>
          </div>
          <button
            className="gym-link-button"
            onClick={() => onNavigate("plans")}
          >
            Plans &amp; memberships <span aria-hidden="true">↗</span>
          </button>
        </div>

        {error && (
          <p role="alert" className="gym-error">
            {error}
          </p>
        )}

        <section className="gym-stats" aria-label="Gym summary">
          <StatCard
            label="Active members"
            value={summary.active_members}
            detail="With a valid membership today"
            color="mint"
          />
          <StatCard
            label="Expiring soon"
            value={summary.expiring_soon}
            detail="Within the next 7 days"
            color="peach"
          />
          <StatCard
            label="Member check-ins"
            value={summary.member_checkins_today}
            detail="Unique members today"
            color="blue"
          />
          <StatCard
            label="Staff attendance"
            value={summary.staff_logins_today}
            detail="Staff signed in today"
            color="lavender"
          />
          <StatCard
            label="New members"
            value={summary.new_members_this_month}
            detail="Registered this month"
            color="blue"
          />
          <StatCard
            label="Fees collected"
            value={money(summary.collected_this_month)}
            detail="Payments received this month"
            color="mint"
          />
          <StatCard
            label="Fees due"
            value={money(summary.fees_due)}
            detail="Total outstanding balance"
            color="peach"
          />
        </section>

        <section className="gym-panel gym-attendance">
          <div className="gym-panel-heading">
            <h2>Today’s attendance</h2>
            <div className="gym-switch" aria-label="Attendance group">
              <button
                aria-pressed={showMembers}
                onClick={() => setAttendanceView("members")}
              >
                Members
              </button>
              <button
                aria-pressed={!showMembers}
                onClick={() => setAttendanceView("staff")}
              >
                Staff
              </button>
            </div>
          </div>
          <DataTable
            columns={[
              attendanceColumns[0],
              {
                ...attendanceColumns[1],
                label: showMembers ? "First check-in" : "First login",
              },
            ]}
            rows={
              showMembers ? data?.member_attendance : data?.staff_attendance
            }
            emptyText={
              showMembers
                ? "No member check-ins today."
                : "No staff logins today."
            }
          />
        </section>

        <div className="gym-panels">
          <section className="gym-panel">
            <div className="gym-panel-heading">
              <h2>Recent payments</h2>
              <button
                className="gym-text-button"
                onClick={() => onNavigate("payments")}
              >
                View all
              </button>
            </div>
            <DataTable
              columns={paymentColumns}
              rows={data?.recent_payments}
              emptyText="No payments recorded yet."
            />
          </section>

          <section className="gym-panel">
            <h2>Payment dues</h2>
            <DataTable
              columns={dueColumns}
              rows={data?.payment_dues}
              emptyText="All recorded fees are paid."
            />
          </section>
        </div>

        <button
          className="gym-text-button"
          disabled={loading}
          onClick={() => setRefresh((value) => value + 1)}
        >
          {loading ? "Loading dashboard…" : "Refresh dashboard"}
        </button>
      </div>
    </main>
  );
}
