import { useEffect, useState } from "react";
import { Link,Navigate,NavLink, Outlet, Route,Routes,useNavigate,} from "react-router-dom";
import { apiFetch } from "./api/session";
import AddMember from "./pages/AddMember";
import StaffAccounts from './pages/StaffAccounts';
import ManagePlans from "./pages/ManagePlans";
import OwnerDashboard from "./pages/OwnerDashboard";
import CreateStaff from './pages/CreateStaff';
import GymSignIn from './pages/GymSignIn';


const ownerPaths = {
  dashboard: "/owner",
  staff: "/owner/staff",
  members: "/owner/members",
  payments: "/owner/payments",
  plans: "/owner/plans",
  shop: "/owner/shop",
};

function OwnerLayout({ user, busy, message, onLogout }) {
  return (
    <div className="gym-dashboard">
      <header className="gym-nav">
        <Link to="/owner" className="gym-brand">
          Gym Management
        </Link>

        <nav aria-label="Owner navigation">
          <NavLink to="/owner/staff">Staff account</NavLink>
          <NavLink to="/owner/members">Add member</NavLink>
          <NavLink to="/owner/payments">Payment details</NavLink>
        </nav>
      </header>

      <div className="gym-content">
        <div className="gym-panel-heading">
          <span>Signed in as {user.name} · Owner</span>

          <button
            type="button"
            className="gym-text-button"
            onClick={onLogout}
            disabled={busy}
          >
            {busy ? "Signing out…" : "Sign out"}
          </button>
        </div>

        {message && <p role="alert">{message}</p>}
      </div>

      <Outlet />
    </div>
  );
}

function OwnerHome() {
  const navigate = useNavigate();

  // Supports the onNavigate('plans') buttons in your dashboard component.
  function openPage(page) {
    const path = ownerPaths[page];
    if (path) navigate(path);
  }

  return (
    <>
      <div className="gym-content">
        <div className="gym-panel-heading">
          <Link to="/owner/shop" className="gym-link-button">
            Shop account
          </Link>

          <Link to="/owner/plans" className="gym-link-button">
            Plans &amp; memberships
          </Link>
        </div>
      </div>

      <OwnerDashboard onNavigate={openPage} />
    </>
  );
}

function ShopAccount({ user }) {
  return (
    <main className="gym-content">
      <section className="gym-panel">
        <h1>Shop account</h1>
        <dl>
          <dt>Owner name</dt>
          <dd>{user.name}</dd>

          <dt>Owner email</dt>
          <dd>{user.email}</dd>
        </dl>
      </section>
    </main>
  );
}

function PaymentDetails() {
  return (
    <main className="gym-content">
      <section className="gym-panel">
        <h1>Payment details</h1>
        <p>The payment history and dues list have not been connected yet.</p>
        <Link to="/owner">Back to dashboard</Link>
      </section>
    </main>
  );
}

export default function App() {
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [serverError, setServerError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    async function loadSession() {
      try {
        const response = await apiFetch("/api/session", {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("Could not load the session.");
        }

        const data = await response.json();

        if (!controller.signal.aborted) {
          setUser(data.user ?? null);
        }
      } catch {
        if (!controller.signal.aborted) {
          setServerError(true);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    function onSessionExpired() {
      window.location.reload();
    }

    window.addEventListener("gym-session-expired", onSessionExpired);
    loadSession();

    return () => {
      controller.abort();
      window.removeEventListener("gym-session-expired", onSessionExpired);
    };
  }, []);

  async function handleLogin(event, role) {
    event.preventDefault();

    const form = event.currentTarget;
    const fields = new FormData(form);

    setBusy(true);
    setMessage("");

    try {
      const response = await apiFetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: String(fields.get('email') ?? '').trim(),
          password: String(fields.get('password') ?? ''),
          role: role,
}),
      });

      if (response.status === 429) {
        setMessage("Too many attempts. Wait one minute and try again.");
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        const firstError = Object.values(data.errors ?? {}).flat()[0];
        setMessage(firstError || data.message || "Sign-in failed.");
        return;
      }

      if (!data.user || !["owner", "staff"].includes(data.user.role)) {
        setMessage("This account does not have an owner or staff role.");
        return;
      }

      form.reset();
      setUser(data.user);
      navigate(data.user.role === "owner" ? "/owner" : "/staff", {
        replace: true,
      });
    } catch {
      setMessage("Could not reach Laravel. Check that the backend is running.");
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    setBusy(true);
    setMessage("");

    try {
      const response = await apiFetch("/api/logout", {
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Sign-out failed.");
      }

      setUser(null);
      navigate("/", { replace: true });
    } catch {
      setMessage("Sign-out failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <p role="status">Opening gym…</p>;
  }

  if (serverError) {
    return (
      <main className="gym-content">
        <h1>Could not open the gym</h1>
        <p>Check that Laravel is running, then try again.</p>
        <button type="button" onClick={() => window.location.reload()}>
          Try again
        </button>
      </main>
    );
  }

  if (user?.role === "owner") {
    return (
      <Routes>
        <Route
          path="/owner/login"
          element={
            <GymSignIn
              key="owner-login"
              role="owner"
              busy={busy}
              message={message}
              onLogin={handleLogin}
            />
          }
        />
        <Route
          path="/staff/login"
          element={
            <GymSignIn
              key="staff-login"
              role="staff"
              busy={busy}
              message={message}
              onLogin={handleLogin}
            />
          }
        />
        <Route path="/staff/*" element={<Navigate to="/staff/login" replace />} />
        <Route
          path="/owner"
          element={
            <OwnerLayout
              user={user}
              busy={busy}
              message={message}
              onLogout={handleLogout}
            />
          }
        >
          <Route index element={<OwnerHome />} />
          <Route path="staff" element={<StaffAccounts />} />
          <Route path="members" element={<AddMember canDelete />} />
          <Route path="plans" element={<ManagePlans />} />
          <Route path="payments" element={<PaymentDetails />} />
          <Route path="shop" element={<ShopAccount user={user} />} />
        </Route>
        <Route path="*" element={<Navigate to="/owner" replace />} />
      </Routes>
    );
  }

  if (user?.role === "staff") {
    return (
      <Routes>
        <Route
          path="/staff"
          element={
            <main className="gym-content">
              <header className="gym-panel-heading">
                <p>Signed in as {user.name} · Staff</p>

                <button type="button" onClick={handleLogout} disabled={busy}>
                  {busy ? "Signing out…" : "Sign out"}
                </button>
              </header>

              {message && <p role="alert">{message}</p>}

              <AddMember canDelete={false} />
            </main>
          }
        />

        <Route path="*" element={<Navigate to="/staff" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route
        path="/owner/login"
        element={
          <GymSignIn
            key="owner"
            role="owner"
            busy={busy}
            message={message}
            onLogin={handleLogin}
          />
        }
      />

      <Route
        path="/staff/login"
        element={
          <GymSignIn
            key="staff"
            role="staff"
            busy={busy}
            message={message}
            onLogin={handleLogin}
          />
        }
      />

      <Route path="/staff/*" element={<Navigate to="/staff/login" replace />} />
      <Route path="*" element={<Navigate to="/owner/login" replace />} />
    </Routes>
  );
}
