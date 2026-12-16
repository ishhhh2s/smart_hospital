import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { HOME, useAuth } from '../context/AuthContext';

/** <ProtectedRoute roles={['patient']} /> – wraps a group of routes */
export default function ProtectedRoute({ roles }) {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  if (!user.roleConfirmed) return <Navigate to="/select-role" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={HOME[user.role]} replace />;
  return <Outlet />;
}
