import { useState } from "react";
import { Link } from "react-router-dom";
import { useFetch } from "../../hooks.js";
import { EmptyState, Notice, PageHeader, Spinner } from "../../components/Feedback.jsx";
import StateBadge from "../../components/StateBadge.jsx";
import { SLOT_LABEL } from "../../constants.js";

export default function AdminAlertsPage() {
  const [date, setDate] = useState("");
  const { data, loading, error, reload } = useFetch("/admin/missed-doses", {
    params: { date: date || undefined },
    refreshMs: 60000,
  });

  const alerts = data?.alerts ?? [];

  // Group by ward so the charge nurse can see where the problems are.
  const byWard = alerts.reduce((groups, alert) => {
    const key = alert.patient.ward;
    groups[key] = groups[key] ? [...groups[key], alert] : [alert];
    return groups;
  }, {});

  return (
    <div className="space-y-6">
      <PageHeader
        title="Missed dose alerts"
        subtitle="Doses whose time window ended with no record. Updates every minute."
      >
        <div className="flex items-center gap-2">
          <label htmlFor="alert-date" className="text-sm font-medium text-slate-700">
            Date
          </label>
          <input
            id="alert-date"
            type="date"
            value={date || data?.date || ""}
            onChange={(event) => setDate(event.target.value)}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          {date && (
            <button type="button" onClick={() => setDate("")} className="text-sm font-semibold text-teal-700 underline">
              Today
            </button>
          )}
        </div>
      </PageHeader>

      {error && (
        <Notice type="error" actionLabel="Try again" onAction={reload}>
          <p>{error}</p>
        </Notice>
      )}

      {loading && <Spinner label="Checking for missed doses" />}

      {data && (
        <div
          className={`rounded-xl border p-5 ${
            data.total === 0 ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-rose-200 bg-rose-50 text-rose-900"
          }`}
          role="status"
        >
          <p className="text-3xl font-bold">{data.total}</p>
          <p className="text-sm font-medium">
            {data.total === 0 ? "No missed doses on this date" : `Missed ${data.total === 1 ? "dose" : "doses"} on ${data.date}`}
          </p>
        </div>
      )}

      {data && data.total === 0 && (
        <EmptyState title="Every dose due so far has been recorded">
          New alerts appear here when a time window ends with a dose still unrecorded.
        </EmptyState>
      )}

      {Object.entries(byWard).map(([ward, wardAlerts]) => (
        <section key={ward} className="space-y-3">
          <h2 className="font-bold">
            {ward} <span className="font-normal text-slate-500">({wardAlerts.length})</span>
          </h2>
          <ul className="space-y-2">
            {wardAlerts.map((alert) => (
              <li
                key={`${alert.prescriptionId}-${alert.slot}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-white p-4 shadow-sm"
              >
                <div>
                  <p className="font-semibold">
                    <Link to={`/patients/${alert.patient.id}`} className="hover:underline">
                      {alert.patient.name}
                    </Link>
                    <span className="font-normal text-slate-600">, bed {alert.patient.bed}</span>
                  </p>
                  <p className="text-sm text-slate-700">
                    {alert.medicationName} {alert.dosage}. {SLOT_LABEL[alert.slot]} dose.
                  </p>
                </div>
                <StateBadge state="MISSED" />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
