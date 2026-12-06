import { STATE_LABEL } from "../constants.js";

const STYLES = {
  ADMINISTERED: "bg-emerald-50 text-emerald-800 ring-emerald-600/25",
  DUE: "bg-amber-50 text-amber-900 ring-amber-600/30",
  PENDING: "bg-slate-100 text-slate-700 ring-slate-500/20",
  MISSED: "bg-rose-50 text-rose-800 ring-rose-600/25",
};

const DOTS = {
  ADMINISTERED: "bg-emerald-500",
  DUE: "bg-amber-500",
  PENDING: "bg-slate-400",
  MISSED: "bg-rose-500",
};

// The label is always text, so the status never depends on colour alone.
export default function StateBadge({ state }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${STYLES[state]}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${DOTS[state]}`} aria-hidden="true" />
      {STATE_LABEL[state]}
    </span>
  );
}
