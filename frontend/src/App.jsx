import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth'
import { useAuth } from './useAuth'
import { AppStateProvider } from './store'
import { ThemeProvider } from './ThemeProvider'
import AppShell from './components/AppShell'

const Landing = lazy(() => import('./pages/Landing'))
const Login = lazy(() => import('./pages/Login'))
const Signup = lazy(() => import('./pages/Signup'))
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'))
const ResetPassword = lazy(() => import('./pages/ResetPassword'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Explore = lazy(() => import('./pages/Explore'))
const Requests = lazy(() => import('./pages/Requests'))
const Messages = lazy(() => import('./pages/Messages'))
const Profile = lazy(() => import('./pages/Profile'))
const Settings = lazy(() => import('./pages/Settings'))
const Sessions = lazy(() => import('./pages/Sessions'))
const Favorites = lazy(() => import('./pages/Favorites'))
const Notifications = lazy(() => import('./pages/Notifications'))
const Reviews = lazy(() => import('./pages/Reviews'))

function NotFound() {
  return <div className="grid min-h-[60vh] place-items-center text-center"><div><h1 className="font-headline text-2xl font-bold">Page unavailable</h1><p className="mt-2 text-sm text-on-surface-variant">Return to the dashboard to continue.</p></div></div>
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ThemeProvider>
          <AppStateProvider>
            <Suspense fallback={<RouteLoading />}>
            <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<GuestRoute><Login /></GuestRoute>} />
            <Route path="/signup" element={<GuestRoute><Signup /></GuestRoute>} />
            <Route path="/forgot-password" element={<GuestRoute><ForgotPassword /></GuestRoute>} />
            <Route path="/reset-password" element={<GuestRoute><ResetPassword /></GuestRoute>} />
            <Route element={<ProtectedRoute />}>
              <Route element={<AppShell />}>
                <Route path="dashboard" element={<Dashboard />} />
                <Route path="explore" element={<Explore />} />
                <Route path="requests" element={<Requests />} />
                <Route path="exchanges" element={<Requests key="accepted" defaultTab="accepted" />} />
                <Route path="messages" element={<Messages />} />
                <Route path="profile" element={<Profile />} />
                <Route path="students/:id" element={<Profile />} />
                <Route path="skills" element={<Profile skillsMode />} />
                <Route path="sessions" element={<Sessions />} />
                <Route path="favorites" element={<Favorites />} />
                <Route path="notifications" element={<Notifications />} />
                <Route path="reviews" element={<Reviews />} />
                <Route path="settings" element={<Settings />} />
                <Route path="dashboard-sessions" element={<Navigate to="/sessions" replace />} />
                <Route path="*" element={<NotFound />} />
              </Route>
            </Route>
            <Route path="/app" element={<Navigate to="/dashboard" replace />} />
            <Route path="/app/*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
            </Suspense>
          </AppStateProvider>
        </ThemeProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}

function ProtectedRoute() {
  const { isAuthenticated, isLoading, user } = useAuth()
  if (isLoading) return <RouteLoading />
  return isAuthenticated ? <Outlet key={user?.id} /> : <Navigate to="/login" replace />
}

function GuestRoute({ children }) {
  const { isAuthenticated, isLoading } = useAuth()
  if (isLoading) return <RouteLoading />
  return isAuthenticated ? <Navigate to="/dashboard" replace /> : children
}

function RouteLoading() {
  return (
    <main className="grid min-h-screen place-items-center bg-surface-subtle">
      <p className="text-sm text-on-surface-variant">Loading QuickSkill...</p>
    </main>
  )
}
