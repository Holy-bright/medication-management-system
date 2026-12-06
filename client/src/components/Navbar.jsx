import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

const linkClass = ({ isActive }) =>
  `rounded-md px-3 py-2 text-sm font-medium transition-colors ${
    isActive ? "bg-teal-800 text-white" : "text-teal-50 hover:bg-teal-700"
  }`;

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const isAdmin = user?.role === "ADMIN";
  const close = () => setOpen(false);

  function handleLogout() {
    logout();
    close();
    navigate("/login");
  }

  return (
    <header className="bg-teal-700 shadow">
      <nav className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3" aria-label="Main">
        <NavLink to="/" className="flex items-center gap-2 text-lg font-bold text-white" onClick={close}>
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-teal-700" aria-hidden="true">
            +
          </span>
          MedTrack
        </NavLink>

        {user && (
          <button
            type="button"
            className="rounded-md px-3 py-2 text-sm font-medium text-white hover:bg-teal-600 md:hidden"
            aria-expanded={open}
            aria-controls="main-menu"
            onClick={() => setOpen((value) => !value)}
          >
            {open ? "Close menu" : "Menu"}
          </button>
        )}

        {user && (
          <div
            id="main-menu"
            className={`${open ? "flex" : "hidden"} w-full flex-col gap-1 md:flex md:w-auto md:flex-row md:items-center md:gap-2`}
          >
            <NavLink to="/" end className={linkClass} onClick={close}>
              Today
            </NavLink>
            <NavLink to="/patients" className={linkClass} onClick={close}>
              Patients
            </NavLink>
            {isAdmin && (
              <>
                <NavLink to="/admin/alerts" className={linkClass} onClick={close}>
                  Missed dose alerts
                </NavLink>
                <NavLink to="/admin/patients" className={linkClass} onClick={close}>
                  Manage patients
                </NavLink>
              </>
            )}
            <span className="hidden px-2 text-xs text-teal-100 lg:inline">
              {user.name ?? user.email ?? "Signed in"} ({isAdmin ? "Admin" : "Nurse"})
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-md px-3 py-2 text-left text-sm font-medium text-teal-50 hover:bg-teal-700"
            >
              Log out
            </button>
          </div>
        )}
      </nav>
    </header>
  );
}
