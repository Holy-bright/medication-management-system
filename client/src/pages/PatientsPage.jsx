import { useState } from "react";
import { Link } from "react-router-dom";
import { useDebouncedValue, useFetch } from "../hooks.js";
import { EmptyState, Notice, PageHeader, Spinner } from "../components/Feedback.jsx";
import { SLOT_LABEL } from "../constants.js";

const PAGE_SIZE = 8;

export default function PatientsPage() {
  const [search, setSearch] = useState("");
  const [ward, setWard] = useState("");
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebouncedValue(search);

  const { data: wards } = useFetch("/patients/wards");
  const { data, loading, error, reload } = useFetch("/patients", {
    params: { search: debouncedSearch || undefined, ward: ward || undefined, page, limit: PAGE_SIZE },
  });

  const patients = data?.data ?? [];
  const meta = data?.meta;

  return (
    <div className="space-y-6">
      <PageHeader title="Patients" subtitle="Patients assigned to you and their current medications." />

      <div className="flex flex-wrap gap-3">
        <div className="min-w-60 flex-1">
          <label htmlFor="patient-search" className="sr-only">
            Search patients
          </label>
          <input
            id="patient-search"
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search by name or record number"
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2"
          />
        </div>
        <div>
          <label htmlFor="patient-ward" className="sr-only">
            Filter by ward
          </label>
          <select
            id="patient-ward"
            value={ward}
            onChange={(event) => {
              setWard(event.target.value);
              setPage(1);
            }}
            className="rounded-md border border-slate-300 bg-white px-3 py-2"
          >
            <option value="">All wards</option>
            {(wards ?? []).map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <Notice type="error" actionLabel="Try again" onAction={reload}>
          <p>{error}</p>
        </Notice>
      )}

      {loading && <Spinner label="Loading patients" />}

      {!loading && !error && patients.length === 0 && (
        <EmptyState title="No patients found">Try a different name or clear the ward filter.</EmptyState>
      )}

      <ul className="grid gap-4 md:grid-cols-2">
        {patients.map((patient) => (
          <li key={patient.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-bold">
                  <Link to={`/patients/${patient.id}`} className="hover:underline">
                    {patient.name}
                  </Link>
                </h2>
                <p className="text-sm text-slate-600">
                  {patient.ward}, bed {patient.bed}
                </p>
                <p className="text-xs text-slate-500">Record {patient.recordNumber}</p>
              </div>
              <Link
                to={`/patients/${patient.id}`}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-100"
              >
                Open
              </Link>
            </div>

            <ul className="mt-3 space-y-1">
              {patient.prescriptions.length === 0 && (
                <li className="text-sm text-slate-500">No active medications</li>
              )}
              {patient.prescriptions.map((prescription) => (
                <li key={prescription.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span>
                    <span className="font-medium">{prescription.medicationName}</span> {prescription.dosage}
                  </span>
                  <span className="text-xs text-slate-500">
                    {prescription.slots.map((slot) => SLOT_LABEL[slot]).join(", ")}
                  </span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>

      {meta && meta.totalPages > 1 && (
        <nav className="flex items-center justify-between" aria-label="Pagination">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((value) => value - 1)}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium disabled:opacity-50"
          >
            Previous
          </button>
          <p className="text-sm text-slate-600">
            Page {meta.page} of {meta.totalPages}. {meta.total} patients.
          </p>
          <button
            type="button"
            disabled={page >= meta.totalPages}
            onClick={() => setPage((value) => value + 1)}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium disabled:opacity-50"
          >
            Next
          </button>
        </nav>
      )}
    </div>
  );
}
