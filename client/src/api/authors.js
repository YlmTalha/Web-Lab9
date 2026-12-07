// api/authors.js — all author requests
import { request } from './request.js';

const unwrap = (promise) => promise.then((r) => r.data);

export const listAuthors = () => unwrap(request('/api/authors'));
export const createAuthor = (author) => unwrap(request('/api/authors', { method: 'POST', body: author }));
export const updateAuthor = (id, changes) => unwrap(request(`/api/authors/${id}`, { method: 'PATCH', body: changes }));
export const deleteAuthor = (id) => unwrap(request(`/api/authors/${id}`, { method: 'DELETE' }));
