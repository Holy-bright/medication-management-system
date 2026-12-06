import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, getErrorMessage } from "../api.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useFetch } from "../hooks.js";
import { EmptyState, Notice, PageHeader, Spinner } from "../components/Feedback.jsx";
import { SLOTS, SLOT_LABEL } from "../constants.js";

function PrescriptionForm({ patientId, onSaved }) {
  const [medicationName, setMedicationName] = useState("");
  const [dosage, setDosage] = useState("");
  const [instructions, setInstructions] = useState("");
  const [slots, setSlots] = useState([]);
  const [endDate, setEndDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  function toggleSlot(key) {
    setSlots((current) => (current.includes(key) ? current.filter((item) => item !== key) : [...current, key]));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (slots.length === 0) {
      setError("Choose at least one time slot");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.post(`/admin/patients/${patientId}/prescriptions`, {
        medicationName: medicationName.trim(),
        dosage: dosage.trim(),
        instructions: instructions.trim() || undefined,
        slots,
        endDate: endDate || undefined,
      });
      setMedicationName("");
      setDosage("");
      setInstructions("");
      setSlots([]);
      setEndDate("");
      onSaved();
    } catch (saveError) {
      setError(getErrorMessage(saveError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="font-bold">Add a prescription</h2>
      {error && <Notice type="error">{error}</Notice>}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="rx-name" className="block text-sm font-medium text-slate-700">
            Medicine
          </label>
          <input
            id="rx-name"
            required
            maxLength={100}
            value={medicationName}
            onChange={(event) => setMedicationName(event.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
          />
        </div>
        <div>
          <label htmlFor="rx-dosage" className="block text-sm font-medium text-slate-700">
            Dose
          </label>
          <input
            id="rx-dosage"
            required
            maxLength={50}
            placeholder="500 mg"
            value={dosage}
            onChange={(event) => setDosage(event.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
          />
        </div>
      </div>

      <div>
        <label htmlFor="rx-instructions" className="block text-sm font-medium text-slate-700">
          Instructions (optional)
        </label>
        <input
          id="rx-instructions"
          maxLength={200}
          value={instructions}
          onChange={(event) => setInstructions(event.target.value)}
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
        />
      </div>

      <fieldset>
        <legend className="text-sm font-medium text-slate-700">Time slots</legend>
        <div className="mt-2 flex flex-wrap gap-4">
          {SLOTS.map((slot) => (
            <label key={slot.key} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={slots.includes(slot.key)} onChange={() => toggleSlot(slot.key)} />
              {slot.label}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="rx-end" className="block text-sm font-medium text-slate-700">
          Last day of the course (optional)
        </label>
        <input
          id="rx-end"
          type="date"
          value={endDate}
          onChange={(event) => setEndDate(event.target.value)}
          className="mt-1 rounded-md border border-slate-300 px-3 py-2"
        />
      </div>

      <button
        type="submit"
        disabled={saving}
        className="rounded-md bg-teal-700 px-4 py-2 font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
      >
        {saving ? "Saving" : "Add prescription"}
      </button>
    </form>
  );
}

export default function PatientDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data: patient, loading, error, reload } = useFetch(`/patients/${id}`);
  const [notice, setNotice] = useState(null);
  const [stoppingId, setStoppingId] = useState(null);

  const isAdmin = user?.role === "ADMIN";

  async function handleStop(prescription) {
    const confirmed = window.confirm(
      `Stop ${prescription.medicationName}? It will give no more doses from today.`,
    );
    if (!confirmed) return;

    setStoppingId(prescription.id);
    try {
      await api.patch(`/admin/prescriptions/${prescription.id}/stop`);
      setNotice({ type: "success", text: `${prescription.medicationName} was stopped.` });
      reload();
    } catch (stopError) {
      setNotice({ type: "error", text: getErrorMessage(stopError) });
      reload();
    } finally {
      setStoppingId(null);
    }
  }

  if (loading) return <Spinner label="Loading the patient" />;

  if (error) {
    return (
      <div className="space-y-4">
        <Notice type="error" actionLabel="Try again" onAction={reload}>
          <p>{error}</p>
        </Notice>
        <Link to="/patients" className="font-semibold text-teal-700 underline">
          Back to patients
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link to="/patients" className="text-sm font-semibold text-teal-700 underline">
        Back to patients
      </Link>

      <PageHeader
        title={patient.name}
        subtitle={`${patient.ward}, bed ${patient.bed}. Record ${patient.recordNumber}`}
      />

      {notice && (
        <Notice type={notice.type} onClose={() => setNotice(null)}>
          <p>{notice.text}</p>
        </Notice>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-bold">Nurses looking after this patient</h2>
        <p className="mt-1 text-sm text-slate-600">
          {patient.nurses.length > 0 ? patient.nurses.map((nurse) => nurse.name).join(", ") : "No nurse assigned yet"}
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-bold">Active prescriptions</h2>
        {patient.prescriptions.length === 0 ? (
          <EmptyState title="No active prescriptions" />
        ) : (
          <ul className="space-y-3">
            {patient.prescriptions.map((prescription) => (
              <li
                key={prescription.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div>
                  <p className="font-semibold">
                    {prescription.medicationName} <span className="font-normal">{prescription.dosage}</span>
                  </p>
                  <p className="text-sm text-slate-600">
                    {prescription.slots.map((slot) => SLOT_LABEL[slot]).join(", ")}
                    {prescription.endDate ? `. Until ${prescription.endDate}` : ""}
                  </p>
                  {prescription.instructions && (
                    <p className="text-xs text-slate-500">{prescription.instructions}</p>
                  )}
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    disabled={stoppingId === prescription.id}
                    onClick={() => handleStop(prescription)}
                    className="rounded-md border border-rose-300 px-3 py-1.5 text-sm font-semibold text-rose-800 hover:bg-rose-50 disabled:opacity-60"
                  >
                    {stoppingId === prescription.id ? "Stopping" : "Stop"}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {isAdmin && <PrescriptionForm patientId={patient.id} onSaved={reload} />}
    </div>
  );
}
