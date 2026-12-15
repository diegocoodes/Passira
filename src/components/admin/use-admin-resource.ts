'use client';
import { useEffect, useState, useCallback, useRef } from 'react';
import { requestJson } from '@/lib/api-client';

// A new request only starts after the previous request finishes. Changing URL
// aborts the previous generation, including a delayed retry.
export function useAdminResource<T>(url: string | null, interval = 0) {
  const [state, setState] = useState<{ data: T | null; error: string; loading: boolean }>({ data: null, error: '', loading: true });
  const lastUrl = useRef<string | null>(null);
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision(value => value + 1), []);
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController(); let timer: number; let failures = 0;
    setState(previous => ({ data: lastUrl.current === url ? previous.data : null, error: '', loading: true }));
    lastUrl.current = url;
    const load = async () => {
      try {
        const data = await requestJson<T>(url, { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]) });
        if (!controller.signal.aborted) { setState({ data, error: '', loading: false }); failures = 0; }
      } catch (error) {
        if (!controller.signal.aborted) { failures++; setState(previous => ({ ...previous, loading: false, error: error instanceof Error ? error.message : 'Não foi possível atualizar.' })); }
      }
      if (!controller.signal.aborted && (interval || failures)) timer = window.setTimeout(load, failures ? Math.min(60000, 3000 * 2 ** Math.min(failures - 1, 5)) : interval);
    };
    void load();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [url, interval, revision]);
  return { ...state, refresh };
}
