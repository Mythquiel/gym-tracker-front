import { BrowserRouter as Router, Routes, Route, Navigate, Outlet } from 'react-router-dom'
import { Layout } from './components/layout/Layout'
import { Dashboard } from './pages/Dashboard'
import { WorkoutsPage } from './pages/WorkoutsPage'
import { WorkoutDetailPage } from './pages/WorkoutDetailPage'
import { EditWorkoutPage } from './pages/EditWorkoutPage'
import { NewWorkoutPage } from './pages/NewWorkoutPage'
import { ActiveWorkoutPage } from './pages/ActiveWorkoutPage'
import { ProgressPage } from './pages/ProgressPage'
import { ExerciseLibraryPage } from './pages/ExerciseLibraryPage'
import { ExerciseDetailPage } from './pages/ExerciseDetailPage'
import { SettingsPage } from './pages/SettingsPage'
import { AdminPage } from './pages/AdminPage'
import { LoginPage } from './pages/LoginPage'
import { RegisterPage } from './pages/RegisterPage'
import { ForgotPasswordPage } from './pages/ForgotPasswordPage'
import { ResetPasswordPage } from './pages/ResetPasswordPage'
import { AuthProvider, useAuth } from './auth/AuthContext'
import { useKeyboardViewport } from './hooks/useKeyboardViewport'
import { LoadGate } from './components/state/LoadGate'
import { ErrorState } from './components/state/ErrorState'
import { useTranslation } from './i18n/useTranslation'

function ProtectedRoute() {
  const { isAuthenticated, loading, sessionError, reloadSession } = useAuth();
  const { t } = useTranslation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  // The session check could not reach the server: that is not "logged out". Offer a retry instead of the login page.
  if (!isAuthenticated && sessionError) {
    return (
      <div className="auth-page flex items-center justify-center bg-background">
        <ErrorState className="w-full max-w-md" title={t('state.error.session')} kind={sessionError} onRetry={reloadSession} />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}

// Nested inside ProtectedRoute, so the user is already known here. The API enforces the same rule server-side.
function AdminRoute() {
  const { user } = useAuth();

  if (!user?.isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}

function PublicRoute() {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}

function App() {
  // At the root: dialogs are portaled and pages outside <Layout> (login) read the same variables.
  useKeyboardViewport();
  return (
    <Router>
      <AuthProvider>
        <Routes>
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          {/* Public routes */}
          <Route element={<PublicRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          {/* Protected routes */}
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<Layout />}>
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="dashboard" element={<LoadGate resources={['workouts']} soft={['profile']} title="nav.dashboard"><Dashboard /></LoadGate>} />
              <Route path="workouts" element={<LoadGate resources={['workouts']} soft={['profile']} title="workouts.title"><WorkoutsPage /></LoadGate>} />
              <Route path="workouts/:id" element={<LoadGate resources={['workouts']} soft={['profile']} title="nav.workouts"><WorkoutDetailPage /></LoadGate>} />
              <Route path="workouts/:id/edit" element={<LoadGate resources={['workouts']} soft={['exercises', 'profile']} title="nav.workouts"><EditWorkoutPage /></LoadGate>} />
              <Route path="workouts/new" element={<NewWorkoutPage />} />
              <Route path="workouts/active/:id" element={<LoadGate resources={['workouts']} soft={['exercises', 'profile']} title="nav.workouts"><ActiveWorkoutPage /></LoadGate>} />
              <Route path="progress" element={<LoadGate resources={['workouts', 'exercises']} soft={['profile']} title="progress.title"><ProgressPage /></LoadGate>} />
              <Route path="exercises" element={<LoadGate resources={['exercises']} soft={['profile', 'workouts']} title="exerciseLibrary.title"><ExerciseLibraryPage /></LoadGate>} />
              <Route path="exercises/:id" element={<LoadGate resources={['exercises']} soft={['workouts', 'profile']} title="nav.exercises"><ExerciseDetailPage /></LoadGate>} />
              <Route path="settings" element={<SettingsPage />} />
              <Route element={<AdminRoute />}>
                <Route path="admin" element={<AdminPage />} />
              </Route>
            </Route>
          </Route>
        </Routes>
      </AuthProvider>
    </Router>
  )
}

export default App
