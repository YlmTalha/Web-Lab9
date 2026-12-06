// api/request.js — the one request helper shared by books.js, authors.js and auth.js
// (books.js, authors.js ve auth.js'in ortak kullandığı tek istek yardımcısı)
const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

// The current token and the function to call on a 401. AuthContext sets both.
// (Geçerli token ve 401'de çağrılacak fonksiyon. İkisini de AuthContext ayarlar.)
let authToken = null;
let onUnauthorized = null;

export function setAuthToken(token) {
  authToken = token;
}
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

// Adds "Authorization: Bearer <token>" when a token exists, sets Content-Type only when there is
// a body, checks response.ok, turns { error, details } into an Error and handles 204.
// (Token varsa Authorization header'ını ekler; gövde varsa Content-Type koyar; response.ok'u kontrol eder;
//  { error, details }'i Error'a çevirir; 204'ü ele alır.)
export async function request(path, { method = 'GET', body, signal } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const sentToken = authToken;
  if (sentToken) headers.Authorization = `Bearer ${sentToken}`;

  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    signal,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  // A 401 for a request that carried a token means the session is over (expired or invalid)
  // (Token gönderilen bir istekte 401 gelmesi oturumun bittiği anlamına gelir — süresi dolmuş ya da geçersiz)
  if (response.status === 401 && sentToken && onUnauthorized) onUnauthorized();

  if (response.status === 204) return { data: null, headers: response.headers };

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(data?.error ?? `Request failed with status ${response.status}`);
    error.details = data?.details ?? []; // one message per failing field (her hatalı alan için bir mesaj)
    error.status = response.status;
    throw error;
  }
  return { data, headers: response.headers };
}

// Builds a safe, encoded query string; empty values are left out
// (Güvenli, kodlanmış bir query string oluşturur; boş değerler atlanır)
export function toQueryString(params = {}) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== '' && value !== undefined && value !== null) search.set(key, value);
  }
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}
