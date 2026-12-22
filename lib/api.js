import { useCallback, useEffect, useRef, useState } from 'react';

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function buildUrl(path, params) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params || {})) {
    if (value !== undefined && value !== null && value !== '') query.set(key, value);
  }
  const text = query.toString();
  return text ? `${path}?${text}` : path;
}

async function request(path, { method = 'GET', params, body, signal } = {}) {
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  let response;
  try {
    response = await fetch(buildUrl(path, params), {
      method,
      signal,
      headers: body && !isForm ? { 'Content-Type': 'application/json' } : undefined,
      body: body && !isForm ? JSON.stringify(body) : body,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError(0, "Serverga ulanib bo'lmadi. Internet aloqasini tekshiring.");
  }
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new ApiError(
      response.status,
      payload?.error || "So'rovni bajarib bo'lmadi. Qayta urinib ko'ring."
    );
  }
  return response;
}

/** Calls an API route and returns its JSON. Throws ApiError with a readable message. */
export async function api(path, options) {
  return (await request(path, options)).json();
}

/** Downloads a file from an API route under the name the server suggests. */
export async function download(path, params) {
  const response = await request(path, { params });
  const name = /filename="([^"]+)"/.exec(response.headers.get('Content-Disposition') || '')?.[1];
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = name || 'export.xlsx';
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * Loads data for a page. While parameters change, the previous result stays on
 * screen and an outdated response is dropped, so fast typing in a search box
 * cannot show results for an earlier word.
 */
export function useApi(path, params) {
  const [state, setState] = useState({ data: null, error: null, isLoading: true });
  const [version, setVersion] = useState(0);
  const key = path ? buildUrl(path, params) : null;

  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    setState((previous) => ({ ...previous, isLoading: true }));
    api(key, { signal: controller.signal })
      .then((data) => setState({ data, error: null, isLoading: false }))
      .catch((error) => {
        if (error.name === 'AbortError') return;
        setState((previous) => ({ ...previous, error, isLoading: false }));
      });
    return () => controller.abort();
  }, [key, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { ...state, reload };
}

/** The value after it has stopped changing for `delay` milliseconds. */
export function useDebounced(value, delay = 300) {
  const [settled, setSettled] = useState(value);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}
