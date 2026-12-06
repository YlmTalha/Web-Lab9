// api/auth.js — register, login and "who am I" (kayıt, giriş ve "ben kimim")
import { request } from './request.js';

const unwrap = (promise) => promise.then((r) => r.data);

// Returns the new user (yeni kullanıcıyı döner)
export const register = (email, password) =>
  unwrap(request('/api/auth/register', { method: 'POST', body: { email, password } }));

// Returns { token, user } (token ve kullanıcıyı döner)
export const login = (email, password) =>
  unwrap(request('/api/auth/login', { method: 'POST', body: { email, password } }));

// The user the current token belongs to (geçerli token'ın sahibi olan kullanıcı)
export const getMe = () => unwrap(request('/api/me'));
