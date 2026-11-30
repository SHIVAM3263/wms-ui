import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Box, CircularProgress } from '@mui/material';
import { lazy, Suspense, type ReactNode } from 'react';
import { useAuth } from './auth/AuthContext';
import { canManageUsers, canViewDashboard } from './auth/roles';
import type { Role } from './api/types';
import AppLayout from './components/AppLayout';
import LoginPage from './pages/LoginPage';
import MapPage from './pages/MapPage';
import ShuttlePage from './pages/ShuttlePage';
import UsersPage from './pages/UsersPage';
import { ForbiddenPage, NotFoundPage } from './pages/StatusPages';

// Recharts is only needed on the dashboard; keep it out of the initial bundle.
const DashboardPage = lazy(() => import('./pages/DashboardPage'));

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, initialising } = useAuth();
  const location = useLocation();
  if (initialising) {
    return (
      <Box sx={{ display: 'grid', placeItems: 'center', minHeight: '100vh' }}>
        <CircularProgress aria-label="Loading session" />
      </Box>
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <>{children}</>;
}

function RequireRole({ allow, children }: { allow: (role?: Role) => boolean; children: ReactNode }) {
  const { user } = useAuth();
  return allow(user?.role) ? <>{children}</> : <ForbiddenPage />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        }
      >
        <Route index element={<MapPage />} />
        <Route path="/shuttle" element={<ShuttlePage />} />
        <Route
          path="/dashboard"
          element={
            <RequireRole allow={canViewDashboard}>
              <Suspense fallback={<CircularProgress aria-label="Loading dashboard" />}>
                <DashboardPage />
              </Suspense>
            </RequireRole>
          }
        />
        <Route
          path="/users"
          element={
            <RequireRole allow={canManageUsers}>
              <UsersPage />
            </RequireRole>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
