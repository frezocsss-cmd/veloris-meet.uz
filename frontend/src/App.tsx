import { AnimatePresence, motion } from 'framer-motion'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import ProtectedRoute from '@/components/ProtectedRoute'
import Landing from '@/pages/Landing'
import Login from '@/pages/Login'
import Signup from '@/pages/Signup'
import ForgotPassword from '@/pages/ForgotPassword'
import ResetPassword from '@/pages/ResetPassword'
import Dashboard from '@/pages/Dashboard'
import Schedule from '@/pages/Schedule'
import History from '@/pages/History'
import Settings from '@/pages/Settings'
import Join from '@/pages/Join'
import Meeting from '@/pages/Meeting'
import NotFound from '@/pages/NotFound'
import { useAuth } from '@/hooks/useAuth'

function ScrollToTop() {
  const { pathname } = useLocation()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior }) }, [pathname])
  return null
}

import { useEffect } from 'react'

export default function App() {
  const location = useLocation()
  const { user, loading } = useAuth()
  const inMeeting = location.pathname.startsWith('/meeting/')

  return (
    <>
      <ScrollToTop />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={inMeeting ? location.pathname : location.pathname.split('/').slice(0, 2).join('/')}
          initial={{ opacity: 0, y: inMeeting ? 0 : 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: inMeeting ? 0 : -6 }}
          transition={{ duration: inMeeting ? 0.2 : 0.32, ease: [0.22, 1, 0.36, 1] }}
        >
          <Routes location={location}>
            <Route path="/" element={!loading && user ? <Navigate to="/dashboard" replace /> : <Landing />} />
            <Route path="/login" element={!loading && user ? <Navigate to="/dashboard" replace /> : <Login />} />
            <Route path="/signup" element={!loading && user ? <Navigate to="/dashboard" replace /> : <Signup />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />

            <Route element={<ProtectedRoute />}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/schedule" element={<Schedule />} />
              <Route path="/history" element={<History />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/join/:code" element={<Join />} />
              <Route path="/meeting/:id" element={<Meeting />} />
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
        </motion.div>
      </AnimatePresence>
    </>
  )
}
