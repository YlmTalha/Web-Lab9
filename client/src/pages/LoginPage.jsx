// pages/LoginPage.jsx — sign in or create an account (giriş yap ya da hesap oluştur)
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';

export default function LoginPage() {
  const { login, register, notice } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // The page the visitor originally asked for; ProtectedRoute put it in location.state
  // (Ziyaretçinin ilk istediği sayfa; ProtectedRoute bunu location.state'e koydu)
  const from = location.state?.from?.pathname ?? '/';

  const [mode, setMode] = useState('login'); // 'login' or 'register' (giriş ya da kayıt)
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      if (mode === 'login') await login(email, password);
      else await register(email, password);
      navigate(from, { replace: true }); // back to the page that was asked for (istenen sayfaya geri dön)
    } catch (err) {
      setError(err); // the server's message, e.g. 409 or 401 (server'ın mesajı)
      setSubmitting(false);
    }
  }

  function switchMode() {
    setMode(mode === 'login' ? 'register' : 'login');
    setError(null);
  }

  return (
    <main className="login">
      <h1>Reading List</h1>
      <section>
        <h2>{mode === 'login' ? 'Sign in' : 'Create an account'}</h2>
        {notice && <p className="notice">{notice}</p>}
        <form onSubmit={handleSubmit} className="stack">
          <label>
            E-mail
            <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label>
            Password
            <input
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {mode === 'register' && <small>At least 8 characters.</small>}
          <button type="submit" disabled={submitting}>
            {submitting ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}
          </button>
        </form>
        <ErrorMessage error={error} />
        <p>
          {mode === 'login' ? 'No account yet? ' : 'Already have an account? '}
          <button type="button" className="link" onClick={switchMode}>
            {mode === 'login' ? 'Create one' : 'Sign in'}
          </button>
        </p>
      </section>
    </main>
  );
}
