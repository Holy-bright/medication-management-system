export function Spinner({ label = "Loading" }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-slate-500" role="status">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-teal-600" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

const NOTICE_STYLES = {
  error: "border-rose-200 bg-rose-50 text-rose-900",
  warning: "border-amber-200 bg-amber-50 text-amber-900",
  success: "border-emerald-200 bg-emerald-50 text-emerald-900",
  info: "border-sky-200 bg-sky-50 text-sky-900",
};

export function Notice({ type = "info", children, onClose, actionLabel, onAction }) {
  return (
    <div
      role={type === "error" ? "alert" : "status"}
      className={`flex items-start justify-between gap-4 rounded-lg border px-4 py-3 text-sm ${NOTICE_STYLES[type]}`}
    >
      <div className="space-y-1">{children}</div>
      <div className="flex shrink-0 items-center gap-3">
        {onAction && (
          <button type="button" onClick={onAction} className="font-semibold underline">
            {actionLabel}
          </button>
        )}
        {onClose && (
          <button type="button" onClick={onClose} aria-label="Dismiss message" className="font-semibold">
            Close
          </button>
        )}
      </div>
    </div>
  );
}

export function EmptyState({ title, children }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
      <p className="font-semibold text-slate-800">{title}</p>
      {children && <p className="mt-1 text-sm text-slate-500">{children}</p>}
    </div>
  );
}

export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}
