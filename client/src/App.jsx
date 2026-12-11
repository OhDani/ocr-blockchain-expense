/**
 * App.jsx — Router chính cho FlexiTrip
 */

import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';

// Layout
import Layout from './components/Layout/Layout.jsx';

// Lazy-loaded pages (code splitting for fast initial load on Cloudflare Pages)
const LoginPage = lazy(() => import('./pages/Login/LoginPage.jsx'));
const SetupPage = lazy(() => import('./pages/Setup/SetupPage.jsx'));
const DashboardPage = lazy(() => import('./pages/Dashboard/DashboardPage.jsx'));
const TripsPage = lazy(() => import('./pages/Trips/TripsPage.jsx'));
const ExpensesPage = lazy(() => import('./pages/Expenses/ExpensesPage.jsx'));
const UploadPage = lazy(() => import('./pages/Upload/UploadPage.jsx'));
const AdminDashboard = lazy(() => import('./pages/Admin/AdminDashboard.jsx'));
const AdminExpenses = lazy(() => import('./pages/Admin/AdminExpenses.jsx'));
const AdminDepartments = lazy(() => import('./pages/Admin/AdminDepartments.jsx'));
const AdminUsers = lazy(() => import('./pages/Admin/AdminUsers.jsx'));
const AdminSettings = lazy(() => import('./pages/Admin/AdminSettings.jsx'));
const AdminBlockchain = lazy(() => import('./pages/Admin/AdminBlockchain.jsx'));
const AdminAuditLogs = lazy(() => import('./pages/Admin/AdminAuditLogs.jsx'));
const SettingsPage = lazy(() => import('./pages/Settings/SettingsPage.jsx'));
const ReportsPage = lazy(() => import('./pages/Reports/ReportsPage.jsx'));
const NotificationsPage = lazy(() => import('./pages/Notifications/NotificationsPage.jsx'));
const ActivityPage = lazy(() => import('./pages/Activity/ActivityPage.jsx'));

function PageLoader() {
  return (
    <div className="loading-center" style={{ minHeight: '60vh' }}>
      <div className="spinner" />
    </div>
  );
}

/**
 * Guard: Chỉ Admin mới truy cập được
 */
function AdminRoute({ children }) {
  const { user } = useAuth();
  if (user?.role !== 'ADMIN') return <Navigate to="/" replace />;
  return children;
}

/**
 * Guard: Admin hoặc Manager
 */
function AdminOrManagerRoute({ children }) {
  const { user } = useAuth();
  if (user?.role !== 'ADMIN' && user?.role !== 'MANAGER') return <Navigate to="/" replace />;
  return children;
}

/**
 * Guard: Redirect nếu đã đăng nhập
 */
function GuestRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/" replace />;
  return children;
}

/**
 * Smart Dashboard: Admin → AdminDashboard, Employee/Manager → DashboardPage
 */
function SmartDashboard() {
  const { user } = useAuth();
  return user?.role === 'ADMIN' ? <AdminDashboard /> : <DashboardPage />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route
            path="/login"
            element={<GuestRoute><LoginPage /></GuestRoute>}
          />
          <Route path="/setup" element={<SetupPage />} />

          <Route element={<Layout />}>
            {/* "/" hiện dashboard phù hợp theo role */}
            <Route index element={<SmartDashboard />} />

            {/* Common routes (all logged-in users) */}
            <Route path="trips" element={<TripsPage />} />
            <Route path="expenses" element={<ExpensesPage />} />
            <Route path="upload" element={<UploadPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="admin/reports" element={<ReportsPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="activity" element={<ActivityPage />} />

            {/* Admin / Manager routes */}
            <Route path="admin/users" element={<AdminOrManagerRoute><AdminUsers /></AdminOrManagerRoute>} />

            {/* Admin-only routes */}
            <Route path="admin/expenses" element={<AdminRoute><AdminExpenses /></AdminRoute>} />
            <Route path="admin/departments" element={<AdminRoute><AdminDepartments /></AdminRoute>} />
            <Route path="admin/settings" element={<AdminRoute><AdminSettings /></AdminRoute>} />
            <Route path="admin/blockchain" element={<AdminRoute><AdminBlockchain /></AdminRoute>} />
            <Route path="admin/audit-logs" element={<AdminRoute><AdminAuditLogs /></AdminRoute>} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
