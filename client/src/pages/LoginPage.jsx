import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { getErrorMessage } from "../api.js";
import { Notice } from "../components/Feedback.jsx";

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/" replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await login(email.trim(), password);
      navigate(location.state?.from ?? "/", { replace: true });
    } catch (loginError) {
      setError(getErrorMessage(loginError, "Could not sign in. Check your details and try again."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto grid max-w-4xl gap-8 py-8 md:grid-cols-2 md:py-16">
      <div className="space-y-4">
        <p className="text-sm font-semibold uppercase tracking-wide text-teal-700">
          Supports UN Sustainable Development Goal 3
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          The right medicine, at the right time, for every patient.
        </h1>
        <p className="text-slate-600">
          MedTrack shows nurses which doses are due, records each dose once, and warns the charge nurse when
          a dose is missed. Fewer medication errors means safer care.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold">Sign in</h2>

        {error && <Notice type="error">{error}</Notice>}

        <div>
          <label htmlFor="email" className="block text-sm font-medium text-slate-700">
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
          />
        </div>

        <div>
          <label htmlFor="password" className="block text-sm font-medium text-slate-700">
            Password
          </label>
          <input
            id="password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-md bg-teal-700 px-4 py-2.5 font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
        >
          {submitting ? "Signing in" : "Sign in"}
        </button>

        <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
          <p className="font-semibold text-slate-700">Demo nurse account</p>
          <p>nurse1@hospital.test with password nurse12345</p>
          <button
            type="button"
            className="mt-2 font-semibold text-teal-700 underline"
            onClick={() => {
              setEmail("nurse1@hospital.test");
              setPassword("nurse12345");
            }}
          >
            Fill in the demo nurse
          </button>
        </div>
      </form>
    </div>
  );
}
