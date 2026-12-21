import { lazy, Suspense } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
import { Shell } from '@/components/Shell'
import { ErrorBox, Loading } from '@/components/states'
import Login from '@/pages/Login'
const Overview = lazy(() => import('@/pages/Overview'))
const Alerts = lazy(() => import('@/pages/Alerts'))
const AlertDetailPage = lazy(() => import('@/pages/AlertDetail'))
const AccessPoints = lazy(() => import('@/pages/AccessPoints'))
const Sensors = lazy(() => import('@/pages/Sensors'))
const SensorDetail = lazy(() => import('@/pages/SensorDetail'))
const Captures = lazy(() => import('@/pages/Captures'))
const Admin = lazy(() => import('@/pages/Admin'))
import { Forbidden, NotFound } from '@/pages/Errors'

function RequireAuth() {
  const { user, loading, error, retry } = useAuth()
  const location = useLocation()
  if (loading) return <Loading label="Checking session..." />
  if (error) return <ErrorBox error={error} onRetry={retry} />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  return (
    <Shell>
      <Suspense fallback={<Loading />}>
        <Outlet />
      </Suspense>
    </Shell>
  )
}

function AdminOnly() {
  const { isAdmin } = useAuth()
  return isAdmin ? <Admin /> : <Forbidden />
}

function CapturesOnly() {
  const { isAdmin } = useAuth()
  return isAdmin ? <Captures /> : <Forbidden />
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<RequireAuth />}>
        <Route index element={<Overview />} />
        <Route path="alerts" element={<Alerts />} />
        <Route path="alerts/:id" element={<AlertDetailPage />} />
        <Route path="access-points" element={<AccessPoints />} />
        <Route path="sensors" element={<Sensors />} />
        <Route path="sensors/:id" element={<SensorDetail />} />
        <Route path="captures" element={<CapturesOnly />} />
        <Route path="admin" element={<AdminOnly />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
