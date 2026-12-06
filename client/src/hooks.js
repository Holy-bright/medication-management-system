import { useCallback, useEffect, useState } from "react";
import { api, getErrorMessage, isCancelled } from "./api.js";

/**
 * Loads data from the API. Cancels the request when the page changes,
 * keeps the old data on screen while a refresh runs, and can refresh on a timer.
 */
export function useFetch(url, { params, refreshMs, enabled = true } = {}) {
  const [state, setState] = useState({ data: null, loading: enabled, error: null });
  const [tick, setTick] = useState(0);
  const paramsKey = JSON.stringify(params ?? {});

  useEffect(() => {
    if (!enabled) return undefined;
    const controller = new AbortController();

    setState((previous) => ({ ...previous, loading: previous.data === null, error: null }));

    api
      .get(url, { params: JSON.parse(paramsKey), signal: controller.signal })
      .then((response) => setState({ data: response.data, loading: false, error: null }))
      .catch((error) => {
        if (isCancelled(error)) return;
        setState((previous) => ({ ...previous, loading: false, error: getErrorMessage(error) }));
      });

    return () => controller.abort();
  }, [url, paramsKey, tick, enabled]);

  useEffect(() => {
    if (!refreshMs || !enabled) return undefined;
    const timer = setInterval(() => setTick((value) => value + 1), refreshMs);
    return () => clearInterval(timer);
  }, [refreshMs, enabled]);

  const reload = useCallback(() => setTick((value) => value + 1), []);

  return { ...state, reload };
}

/** Returns the value only after it stops changing for a short time. */
export function useDebouncedValue(value, delay = 350) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}
