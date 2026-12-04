import { NavLink, Outlet } from 'react-router-dom';

export default function OwnerLayout() {
  return (
    <div className="gym-dashboard">
      <header className="gym-nav">
        <NavLink to="/owner" end className="gym-brand">
          Gym Management
        </NavLink>

        <nav aria-label="Owner navigation">
          <NavLink to="/owner/staff">Staff account</NavLink>
          <NavLink to="/owner/members">Add member</NavLink>
        </nav>
      </header>

      <div className="owner-session">
  <span>
    Owner <strong>{user.name}</strong>
  </span>

  <button type="button" onClick={onLogout} disabled={busy}>
    {busy ? 'Signing out…' : 'Sign out'}
  </button>
</div>

{message && <p role="alert">{message}</p>}

      <Outlet />
    </div>
  );
}