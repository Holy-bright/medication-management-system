import { useState } from "react";
import { api, getErrorMessage } from "../api.js";
import StateBadge from "./StateBadge.jsx";
import { SLOTS } from "../constants.js";

function formatTime(isoString) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(isoString));
}

/** One dose in the schedule, with the controls to record it. */
export default function DoseItem({ dose, onRecorded, onFailed }) {
  const [confirming, setConfirming] = useState(false);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const canGive = dose.state === "DUE" || dose.state === "MISSED";
  const opensAt = SLOTS.find((slot) => slot.key === dose.slot)?.opensAt;

  async function handleConfirm() {
    setSaving(true);
    try {
      const response = await api.post("/doses", {
        prescriptionId: dose.prescriptionId,
        slot: dose.slot,
        note: note.trim() || undefined,
      });
      setConfirming(false);
      setNote("");
      onRecorded(dose, response.data);
    } catch (error) {
      setConfirming(false);
      onFailed(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <li className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-slate-900">{dose.medicationName}</p>
          <p className="text-sm text-slate-600">{dose.dosage}</p>
        </div>
        <StateBadge state={dose.state} />
      </div>

      {dose.instructions && <p className="mt-1 text-xs text-slate-500">{dose.instructions}</p>}

      {dose.state === "ADMINISTERED" && (
        <p className="mt-2 text-xs text-emerald-800">
          Given at {formatTime(dose.recordedAt)} by {dose.recordedBy}
          {dose.note ? `. Note: ${dose.note}` : ""}
        </p>
      )}

      {dose.state === "PENDING" && (
        <p className="mt-2 text-xs text-slate-500">Opens at {opensAt}</p>
      )}

      {canGive && !confirming && (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className={`mt-3 w-full rounded-md px-3 py-2 text-sm font-semibold text-white ${
            dose.state === "MISSED" ? "bg-rose-700 hover:bg-rose-800" : "bg-teal-700 hover:bg-teal-800"
          }`}
        >
          {dose.state === "MISSED" ? "Record late dose" : "Mark as given"}
        </button>
      )}

      {confirming && (
        <div className="mt-3 space-y-2">
          <label className="block text-xs font-medium text-slate-700" htmlFor={`note-${dose.prescriptionId}-${dose.slot}`}>
            Note (optional)
          </label>
          <input
            id={`note-${dose.prescriptionId}-${dose.slot}`}
            type="text"
            maxLength={200}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
            placeholder="For example: taken with food"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleConfirm}
              disabled={saving}
              className="flex-1 rounded-md bg-teal-700 px-3 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {saving ? "Saving" : "Confirm"}
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              disabled={saving}
              className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </li>
  );
}
