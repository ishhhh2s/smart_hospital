import { useCallback, useEffect, useRef, useState } from 'react';
import api, { errMsg } from '../api/client';

/**
 * useFetch('/appointments', { upcoming: 1 }, { interval: 5000, enabled: true })
 * -> { data, loading, error, reload }
 * `interval` re-fetches silently (used for the live queue).
 */
export default function useFetch(url, params, { interval = 0, enabled = true } = {}) {
  const [state, setState] = useState({ data: null, loading: enabled, error: null });
  const reqId = useRef(0);
  const key = JSON.stringify([url, params]);

  const load = useCallback(async (silent) => {
    if (!enabled || !url) return;
    const id = ++reqId.current;
    if (!silent) setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const { data } = await api.get(url, { params });
      if (id === reqId.current) setState({ data, loading: false, error: null });
    } catch (e) {
      if (id === reqId.current) setState((s) => ({ ...s, loading: false, error: errMsg(e) }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled]);

  useEffect(() => {
    load(false);
    if (!interval || !enabled) return undefined;
    const t = setInterval(() => load(true), interval);
    return () => clearInterval(t);
  }, [load, interval, enabled]);

  // Right after `enabled` flips to true no request has started yet – treat that as "loading", not "empty".
  const loading = state.loading || (enabled && !!url && state.data === null && !state.error);
  return { ...state, loading, reload: () => load(true) };
}
