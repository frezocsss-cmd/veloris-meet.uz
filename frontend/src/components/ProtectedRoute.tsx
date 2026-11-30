import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import Logo from './Logo'

export default function ProtectedRoute() {
  const { user, loading, configured } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-ink">
        <Logo to="/" />
        <div className="h-px w-24 overflow-hidden bg-line">
          <div className="h-full w-1/2 animate-[pulse_1.2s_ease-in-out_infinite] bg-white" />
        </div>
        <p className="veloris-label">Loading workspace</p>
      </div>
    )
  }

  if (!configured || !user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  }

  return <Outlet />
}
