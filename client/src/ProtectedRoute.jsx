// ProtectedRoute.jsx — shows its children only to signed-in users
// (içeriğini sadece giriş yapmış kullanıcılara gösterir)
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext.jsx';

export default function ProtectedRoute({ children }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) {
    // Remember where the visitor wanted to go, so the login page can send them back
    // (Ziyaretçinin gitmek istediği yeri hatırla; login sayfası onu oraya geri gönderebilsin)
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  return children;
}
