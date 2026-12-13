import { useEffect, useState } from 'react';
import { api } from '../api/client.js';

export function useApiData(path, refreshInterval = 0) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let request;

    async function load() {
      request?.abort();
      const controller = new AbortController();
      request = controller;
      try {
        const result = await api.get(path, { signal: controller.signal });
        if (!controller.signal.aborted) { setData(result); setError(''); }
      } catch (failure) {
        if (!controller.signal.aborted) setError(failure.message);
      }
    }

    load();
    const timer = refreshInterval && setInterval(load, refreshInterval);
    if (refreshInterval) window.addEventListener('focus', load);
    return () => {
      request?.abort();
      clearInterval(timer);
      window.removeEventListener('focus', load);
    };
  }, [path, refreshInterval, revision]);

  function reload() {
    setError('');
    setRevision(value => value + 1);
  }

  return { data, error, loading: data === null && !error, reload };
}
