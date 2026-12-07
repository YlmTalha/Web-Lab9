// AuthContext.jsx — the session (user + token) shared by the whole app
// (tüm uygulamanın paylaştığı oturum: kullanıcı + token)
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as authApi from './api/auth.js';
import { setAuthToken, setUnauthorizedHandler } from './api/request.js';

const STORAGE_KEY = 'readinglist.session';
const AuthContext = createContext(null);

// Reads { token, user } from localStorage; nothing else is ever stored there
// (localStorage'dan { token, user } okur; oraya başka hiçbir şey kaydedilmez — şifre asla)
function loadSession() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return saved?.token && saved?.user ? { token: saved.token, user: saved.user } : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  // The initializer runs once, before the first render, so the request helper has the token
  // before the first request of a reloaded page
  // (Başlatıcı ilk render'dan önce bir kez çalışır; böylece yenilenen sayfanın ilk isteğinden önce
  //  request helper token'a sahip olur)
  const [session, setSession] = useState(() => {
    const saved = loadSession();
    setAuthToken(saved?.token ?? null);
    return saved;
  });
  const [notice, setNotice] = useState(''); // e.g. "Your session has expired" (örn. oturum süresi doldu)

  // Keeps the request helper, localStorage and the state in sync
  // (request helper, localStorage ve state'i birbiriyle uyumlu tutar)
  const saveSession = useCallback((next) => {
    setAuthToken(next?.token ?? null);
    try {
      if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      // storage can be unavailable (private mode); the session then lasts until reload
      // (depolama kullanılamayabilir; o zaman oturum sayfa yenilenene kadar sürer)
    }
    setSession(next);
  }, []);

  const logout = useCallback((message = '') => {
    saveSession(null);
    setNotice(message);
  }, [saveSession]);

  const login = useCallback(async (email, password) => {
    const { token, user } = await authApi.login(email, password);
    saveSession({ token, user });
    setNotice('');
    return user;
  }, [saveSession]);

  // Registration creates the account, then signs in with the same credentials
  // (Kayıt hesabı oluşturur, sonra aynı bilgilerle giriş yapar)
  const register = useCallback(async (email, password) => {
    await authApi.register(email, password);
    return login(email, password);
  }, [login]);

  // A 401 for a request that carried our token → the session is over
  // (Token'lı bir isteğe 401 gelirse → oturum bitmiştir)
  useEffect(() => {
    setUnauthorizedHandler(() => logout('Your session has expired. Please sign in again.'));
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const value = useMemo(
    () => ({
      user: session?.user ?? null,
      token: session?.token ?? null,
      isAdmin: session?.user?.role === 'admin',
      notice,
      login,
      register,
      logout,
    }),
    [session, notice, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// useAuth: the hook components use; it fails loudly outside the provider
// (component'lerin kullandığı hook; provider dışında kullanılırsa açıkça hata verir)
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
