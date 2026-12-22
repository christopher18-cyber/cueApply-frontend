import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

export function AppShell() {
  const { user, logout } = useAuth();

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <NavLink to="/runs" className="brand">
            CueApply
          </NavLink>
          <nav className="nav" aria-label="Main">
            <NavLink to="/runs">Jobs</NavLink>
            <NavLink to="/add-job">Add a job</NavLink>
            <NavLink to="/profile">Profile</NavLink>
          </nav>
          <div className="topbar-user">
            <span>{user?.full_name}</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={logout}>
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="page">
        <Outlet />
      </main>
    </>
  );
}