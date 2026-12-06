import { useState } from "react";
import { Link } from "react-router-dom";
import { api, getErrorMessage } from "../../api.js";
import { useFetch } from "../../hooks.js";
import { EmptyState, Notice, PageHeader, Spinner } from "../../components/Feedback.jsx";

function NurseAssigner({ patient, nurses, onResult }) {
  const [selected, setSelected] = useState(patient.nurses.map((nurse) => nurse.id));
  const [saving, setSaving] = useState(false);

  function toggle(id) {
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  async function handleSave() {
    setSaving(true);
    try {
      await api.patch(`/admin/patients/${patient.id}/nurses`, { nurseIds: selected });
      onResult({ type: "success", text: `Nurses updated for ${patient.name}.` });
    } catch (error) {
      onResult({ type: "error", text: getErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mt-3 border-t border-slate-100 pt-3">
      <p className="text-sm font-medium text-slate-700">Assigned nurses</p>
      <div className="mt-2 flex flex-wrap gap-4">
        {nurses.map((nurse) => (
          <label key={nurse.id} className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={selected.includes(nurse.id)} onChange={() => toggle(nurse.id)} />
            {nurse.name}
          </label>
        ))}
      </div>
      <button
        type="button"
        onClick={handleSave}
        disabled={saving}
        className="mt-3 rounded-md border border-slate-300 px-3 py-1.5 text-sm font-semibold hover:bg-slate-100 disabled:opacity-60"
      >
        {saving ? "Saving" : "Save assignment"}
      </button>
    </div>
  );
}

function NewPatientForm({ onCreated }) {
  const [form, setForm] = useState({ name: "", recordNumber: "", ward: "", bed: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.post("/admin/patients", {
        name: form.name.trim(),
        recordNumber: form.recordNumber.trim().toUpperCase(),
        ward: form.ward.trim(),
        bed: form.bed.trim(),
      });
      setForm({ name: "", recordNumber: "", ward: "", bed: "" });
      onCreated();
    } catch (saveError) {
      setError(getErrorMessage(saveError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="font-bold">Add a patient</h2>
      <p className="text-xs text-slate-500">Use made up names only. Never enter real patient details in this demo.</p>
      {error && <Notice type="error">{error}</Notice>}

      <div className="grid gap-4 sm:grid-cols-2">
        {[
          ["name", "Full name", 100],
          ["recordNumber", "Record number (example MRN-3001)", 20],
          ["ward", "Ward", 50],
          ["bed", "Bed", 20],
        ].map(([field, label, max]) => (
          <div key={field}>
            <label htmlFor={`patient-${field}`} className="block text-sm font-medium text-slate-700">
              {label}
            </label>
            <input
              id={`patient-${field}`}
              required
              maxLength={max}
              value={form[field]}
              onChange={update(field)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
            />
          </div>
        ))}
      </div>

      <button
        type="submit"
        disabled={saving}
        className="rounded-md bg-teal-700 px-4 py-2 font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
      >
        {saving ? "Saving" : "Add patient"}
      </button>
    </form>
  );
}

export default function AdminPatientsPage() {
  const patients = useFetch("/patients", { params: { limit: 50 } });
  const nurses = useFetch("/admin/nurses");
  const [notice, setNotice] = useState(null);

  const loading = patients.loading || nurses.loading;
  const error = patients.error || nurses.error;
  const list = patients.data?.data ?? [];

  function handleCreated() {
    setNotice({ type: "success", text: "Patient added. Assign a nurse below so they can see the patient." });
    patients.reload();
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Manage patients" subtitle="Add patients and choose which nurses look after them." />

      {notice && (
        <Notice type={notice.type} onClose={() => setNotice(null)}>
          <p>{notice.text}</p>
        </Notice>
      )}

      <NewPatientForm onCreated={handleCreated} />

      {error && (
        <Notice
          type="error"
          actionLabel="Try again"
          onAction={() => {
            patients.reload();
            nurses.reload();
          }}
        >
          <p>{error}</p>
        </Notice>
      )}

      {loading && <Spinner label="Loading patients" />}

      {!loading && !error && list.length === 0 && <EmptyState title="No patients yet" />}

      <ul className="space-y-4">
        {list.map((patient) => (
          <li key={patient.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="font-bold">
                  <Link to={`/patients/${patient.id}`} className="hover:underline">
                    {patient.name}
                  </Link>
                </h2>
                <p className="text-sm text-slate-600">
                  {patient.ward}, bed {patient.bed}. Record {patient.recordNumber}
                </p>
              </div>
              <Link to={`/patients/${patient.id}`} className="text-sm font-semibold text-teal-700 underline">
                Prescriptions
              </Link>
            </div>
            <NurseAssigner
              patient={patient}
              nurses={nurses.data ?? []}
              onResult={(result) => {
                setNotice(result);
                patients.reload();
              }}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
