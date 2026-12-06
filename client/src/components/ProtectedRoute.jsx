import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { Spinner } from "./Feedback.jsx";

export default function ProtectedRoute({ role, children }) {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  // The role is filled in a moment after sign in when the token does not carry it.
  if (role && !user.role) return <Spinner label="Checking access" />;

  if (role && user.role !== role) {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-xl font-bold">Admin access only</h1>
        <p className="mt-2 text-sm text-slate-600">
          Your account does not have permission to open this page.
        </p>
      </div>
    );
  }

  return children;
}
