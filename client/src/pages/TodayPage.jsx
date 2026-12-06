import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useFetch } from "../hooks.js";
import { useShiftFilters } from "../context/ShiftFilterContext.jsx";
import { EmptyState, Notice, PageHeader, Spinner } from "../components/Feedback.jsx";
import DoseItem from "../components/DoseItem.jsx";
import { SLOTS, STATES, STATE_LABEL } from "../constants.js";

const TILE_STYLES = {
  ADMINISTERED: "border-emerald-200 text-emerald-800",
  DUE: "border-amber-200 text-amber-900",
  PENDING: "border-slate-200 text-slate-700",
  MISSED: "border-rose-200 text-rose-800",
};

function countStates(entries) {
  const counts = { ADMINISTERED: 0, DUE: 0, PENDING: 0, MISSED: 0 };
  for (const entry of entries) {
    for (const dose of entry.doses) counts[dose.state] += 1;
  }
  return counts;
}

function formatLongDate(isoDate) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${isoDate}T00:00:00Z`));
}

export default function TodayPage() {
  const { filters, dispatch } = useShiftFilters();
  const { data, loading, error, reload } = useFetch("/doses/schedule", { refreshMs: 60000 });
  const [notice, setNotice] = useState(null);

  const entries = data?.patients ?? [];

  const wards = useMemo(
    () => [...new Set(entries.map((entry) => entry.patient.ward))].sort(),
    [entries],
  );

  const inWard = useMemo(
    () => entries.filter((entry) => !filters.ward || entry.patient.ward === filters.ward),
    [entries, filters.ward],
  );

  const counts = useMemo(() => countStates(inWard), [inWard]);

  const visible = useMemo(
    () =>
      inWard
        .map((entry) => ({
          ...entry,
          doses: entry.doses.filter((dose) => filters.state === "ALL" || dose.state === filters.state),
        }))
        .filter((entry) => entry.doses.length > 0),
    [inWard, filters.state],
  );

  function handleRecorded(dose, result) {
    const lines = [`${dose.medicationName} ${dose.dosage} recorded for the ${dose.slot.toLowerCase()} slot.`];
    if (result.late) lines.push("This dose was given after its window and is marked late.");
    setNotice({ type: result.warnings.length > 0 ? "warning" : "success", lines, warnings: result.warnings });
    reload();
  }

  function handleFailed(message) {
    setNotice({ type: "error", lines: [message], warnings: [] });
    // Someone else may have recorded the dose, so show the latest state.
    reload();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Today's medication schedule"
        subtitle={data ? `${formatLongDate(data.date)}. Updates every minute.` : "Loading the schedule"}
      >
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="ward-filter" className="text-sm font-medium text-slate-700">
            Ward
          </label>
          <select
            id="ward-filter"
            value={filters.ward}
            onChange={(event) => dispatch({ type: "SET_WARD", ward: event.target.value })}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All wards</option>
            {wards.map((ward) => (
              <option key={ward} value={ward}>
                {ward}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={reload}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-100"
          >
            Refresh
          </button>
        </div>
      </PageHeader>

      {notice && (
        <Notice type={notice.type} onClose={() => setNotice(null)}>
          {notice.lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
          {notice.warnings.map((warning) => (
            <p key={warning} className="font-semibold">
              Alert: {warning}
            </p>
          ))}
        </Notice>
      )}

      {error && (
        <Notice type="error" actionLabel="Try again" onAction={reload}>
          <p>{error}</p>
        </Notice>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4" role="group" aria-label="Filter doses by status">
        {STATES.map((state) => {
          const active = filters.state === state;
          return (
            <button
              key={state}
              type="button"
              aria-pressed={active}
              onClick={() => dispatch({ type: "SET_STATE", state: active ? "ALL" : state })}
              className={`rounded-xl border bg-white p-4 text-left shadow-sm transition ${TILE_STYLES[state]} ${
                active ? "ring-2 ring-teal-600" : "hover:bg-slate-50"
              }`}
            >
              <span className="block text-3xl font-bold">{counts[state]}</span>
              <span className="text-sm font-medium">{STATE_LABEL[state]}</span>
            </button>
          );
        })}
      </div>

      {(filters.state !== "ALL" || filters.ward) && (
        <button
          type="button"
          onClick={() => dispatch({ type: "RESET" })}
          className="text-sm font-semibold text-teal-700 underline"
        >
          Clear filters
        </button>
      )}

      {loading && <Spinner label="Loading the schedule" />}

      {!loading && !error && entries.length === 0 && (
        <EmptyState title="No doses scheduled today">
          You have no patients with active prescriptions. Ask the charge nurse to assign patients to you.
        </EmptyState>
      )}

      {!loading && entries.length > 0 && visible.length === 0 && (
        <EmptyState title="No doses match these filters">Clear the filters to see every dose.</EmptyState>
      )}

      <div className="space-y-5">
        {visible.map(({ patient, doses }) => (
          <section key={patient.id} className="rounded-2xl border border-slate-200 bg-slate-100/60 p-4">
            <header className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold">
                  <Link to={`/patients/${patient.id}`} className="hover:underline">
                    {patient.name}
                  </Link>
                </h2>
                <p className="text-sm text-slate-600">
                  {patient.ward}, bed {patient.bed}. Record {patient.recordNumber}
                </p>
              </div>
            </header>

            <div className="grid gap-4 md:grid-cols-3">
              {SLOTS.map((slot) => {
                const slotDoses = doses.filter((dose) => dose.slot === slot.key);
                return (
                  <div key={slot.key}>
                    <h3 className="mb-2 text-sm font-semibold text-slate-700">
                      {slot.label} <span className="font-normal text-slate-500">({slot.window})</span>
                    </h3>
                    {slotDoses.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-slate-300 px-3 py-4 text-center text-xs text-slate-500">
                        No doses
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {slotDoses.map((dose) => (
                          <DoseItem
                            key={`${dose.prescriptionId}-${dose.slot}`}
                            dose={dose}
                            onRecorded={handleRecorded}
                            onFailed={handleFailed}
                          />
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
