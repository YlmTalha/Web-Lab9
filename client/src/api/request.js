// api/request.js — the one request helper shared by books.js and authors.js
const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

// Sets Content-Type only when there is a body, checks response.ok, turns the
// server's { error, details } into an Error and handles 204 (no body).
// Returns { data, headers } so callers can read headers like X-Total-Count.
export async function request(path, { method = 'GET', body, signal } = {}) {
  const options = { method, signal };
  if (body !== undefined) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(body);
  }

  const response = await fetch(`${BASE_URL}${path}`, options);
  if (response.status === 204) return { data: null, headers: response.headers };

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(data?.error ?? `Request failed with status ${response.status}`);
    error.details = data?.details ?? []; // one message per failing field (400 validation)
    error.status = response.status;
    throw error;
  }
  return { data, headers: response.headers };
}

// Builds a safe, encoded query string; empty values are left out
export function toQueryString(params = {}) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== '' && value !== undefined && value !== null) search.set(key, value);
  }
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}
