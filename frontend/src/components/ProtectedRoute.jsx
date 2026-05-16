import { Navigate, useLocation } from 'react-router-dom';
import { getAccessToken, getStoredUser } from '../auth/session.js';

export default function ProtectedRoute({ children, roles }) {
  const location = useLocation();
  const token = getAccessToken();
  const user = getStoredUser();
  if (!token || !user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (roles && roles.length > 0) {
    const r = String(user.role || '').toLowerCase();
    const ok = roles.map((x) => String(x).toLowerCase()).includes(r);
    if (!ok) {
      return <Navigate to="/dashboard" replace />;
    }
  }
  return children;
}
