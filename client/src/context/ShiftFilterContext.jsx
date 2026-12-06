import { createContext, useContext, useEffect, useMemo, useReducer } from "react";

const STORAGE_KEY = "medtrack_shift_filters";
const DEFAULTS = { ward: "", state: "ALL" };

const ShiftFilterContext = createContext(null);

function initialState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return { ...DEFAULTS, ...saved };
  } catch {
    return DEFAULTS;
  }
}

function reducer(state, action) {
  switch (action.type) {
    case "SET_WARD":
      return { ...state, ward: action.ward };
    case "SET_STATE":
      return { ...state, state: action.state };
    case "RESET":
      return DEFAULTS;
    default:
      return state;
  }
}

/** Keeps the nurse's ward and status filters when they move between pages or reload. */
export function ShiftFilterProvider({ children }) {
  const [filters, dispatch] = useReducer(reducer, undefined, initialState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(filters));
    } catch {
      // Storage can be blocked. The filters still work for this visit.
    }
  }, [filters]);

  const value = useMemo(() => ({ filters, dispatch }), [filters]);

  return <ShiftFilterContext.Provider value={value}>{children}</ShiftFilterContext.Provider>;
}

export function useShiftFilters() {
  const value = useContext(ShiftFilterContext);
  if (!value) throw new Error("useShiftFilters must be used inside ShiftFilterProvider");
  return value;
}
