// api/books.js — all book requests (components never call fetch)
import { request, toQueryString } from './request.js';

// Returns { books, total }; total comes from the X-Total-Count header
export async function listBooks(params, signal) {
  const { data, headers } = await request(`/api/books${toQueryString(params)}`, { signal });
  return { books: data, total: Number(headers.get('X-Total-Count') ?? data.length) };
}

const unwrap = (promise) => promise.then((r) => r.data);

export const getBook = (id) => unwrap(request(`/api/books/${id}`));
export const createBook = (book) => unwrap(request('/api/books', { method: 'POST', body: book }));
export const replaceBook = (id, book) => unwrap(request(`/api/books/${id}`, { method: 'PUT', body: book }));
export const patchBook = (id, changes) => unwrap(request(`/api/books/${id}`, { method: 'PATCH', body: changes }));
export const deleteBook = (id) => unwrap(request(`/api/books/${id}`, { method: 'DELETE' }));
export const getStats = () => unwrap(request('/api/stats'));
