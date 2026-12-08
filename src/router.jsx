import { createBrowserRouter } from 'react-router';
import { GuestOnly, HomeRedirect, RequireAuth, RequirePermission } from './auth/guards';
import AppLayout from './layouts/AppLayout';
import CustomerLayout from './layouts/CustomerLayout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import AppointmentLeadsPage from './pages/AppointmentLeadsPage';
import AgentPerformancePage from './pages/AgentPerformancePage';
import TeamSummaryPage from './pages/TeamSummaryPage';
import TeamPage from './pages/TeamPage';
import UserDetailPage from './pages/UserDetailPage';
import CreateUserPage from './pages/CreateUserPage';
import MoveUsersPage from './pages/MoveUsersPage';
import RolesPage from './pages/RolesPage';
import ProfilePage from './pages/ProfilePage';
import LeadsPage from './pages/LeadsPage';
import CustomerHomePage from './pages/CustomerHomePage';
import { ErrorPage, NotFoundPage } from './pages/NotFoundPage';

/**
 * Route map
 *   /login                public (signed-in users are sent home)
 *   /dashboard ...        staff (token type "user"), some pages need a permission
 *   /customer             customers (token type "master")
 */
export const router = createBrowserRouter([
  {
    errorElement: <ErrorPage />,
    children: [
      { path: '/', element: <HomeRedirect /> },

      { element: <GuestOnly />, children: [{ path: '/login', element: <LoginPage /> }] },

      {
        element: <RequireAuth type="user" />,
        children: [
          {
            element: <AppLayout />,
            errorElement: <ErrorPage />,
            children: [
              { path: '/dashboard', element: <DashboardPage /> },
              { path: '/profile', element: <ProfilePage /> },
              { path: '/roles', element: <RolesPage /> },
              { path: '/admin/dashboard', element: <AdminDashboardPage /> },
              {
                element: <RequirePermission permission="leads.view" />,
                children: [
                  { path: '/leads/personal-loan', element: <LeadsPage /> },
                  { path: '/leads/appointments', element: <AppointmentLeadsPage /> },
                ],
              },
              {
                element: <RequirePermission permission="performance.view" />,
                children: [
                  { path: '/performance/agents', element: <AgentPerformancePage /> },
                  { path: '/performance/summary', element: <TeamSummaryPage /> },
                ],
              },
              { element: <RequirePermission permission="users.view" />, children: [{ path: '/team', element: <TeamPage /> }, { path: '/team/:id', element: <UserDetailPage /> }] },
              { element: <RequirePermission permission="users.create" />, children: [{ path: '/team/new', element: <CreateUserPage /> }] },
              { element: <RequirePermission permission="users.move" />, children: [{ path: '/team/move', element: <MoveUsersPage /> }] },
            ],
          },
        ],
      },

      {
        element: <RequireAuth type="master" />,
        children: [
          { element: <CustomerLayout />, children: [{ path: '/customer', element: <CustomerHomePage /> }] },
        ],
      },

      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
