import { Navigate, Outlet, useLocation } from 'react-router';
import { HOME, useAuth } from './AuthContext';
import FullPageLoader from '../components/FullPageLoader';
import NoAccess from '../components/NoAccess';

/** Only signed-in accounts of the given type ('user' | 'master'). Others go to /login or their own home. */
export function RequireAuth({ type }) {
  const auth = useAuth();
  const location = useLocation();

  if (auth.isLoading) return <FullPageLoader />;
  if (!auth.isAuthenticated) return <Navigate to="/login" replace state={{ from: location }} />;
  if (type && auth.type !== type) return <Navigate to={HOME[auth.type]} replace />;
  return <Outlet />;
}

/** Only staff holding a permission (from GET /permissions). */
export function RequirePermission({ permission }) {
  const { can } = useAuth();
  return can(permission) ? <Outlet /> : <NoAccess />;
}

/** Login page only for signed-out visitors. */
export function GuestOnly() {
  const auth = useAuth();
  if (auth.isLoading) return <FullPageLoader />;
  if (auth.isAuthenticated) return <Navigate to={HOME[auth.type]} replace />;
  return <Outlet />;
}

/** "/" sends people to the right place. */
export function HomeRedirect() {
  const auth = useAuth();
  if (auth.isLoading) return <FullPageLoader />;
  return <Navigate to={auth.isAuthenticated ? HOME[auth.type] : '/login'} replace />;
}
