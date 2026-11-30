// api/authors.js — all author requests
import { request } from './request.js';

const unwrap = (promise) => promise.then((r) => r.data);

export const listAuthors = () => unwrap(request('/api/authors'));
export const createAuthor = (author) => unwrap(request('/api/authors', { method: 'POST', body: author }));
export const deleteAuthor = (id) => unwrap(request(`/api/authors/${id}`, { method: 'DELETE' }));
