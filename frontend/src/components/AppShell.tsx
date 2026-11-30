import { useState, type ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { CalendarDays, History, LayoutDashboard, LogOut, Menu, Settings, Video, X } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import Logo from './Logo'
import Avatar from './Avatar'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'

const nav = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/schedule', label: 'Schedule', icon: CalendarDays },
  { to: '/history', label: 'History', icon: History },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export default function AppShell({ children }: { children: ReactNode }) {
  const { profile, signOut } = useAuth()
  const { notify } = useToast()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)

  const handleSignOut = async () => {
    await signOut()
    notify('Signed out.', 'info')
    navigate('/login')
  }

  const NavContent = ({ onNavigate }: { onNavigate?: () => void }) => (
    <>
      <div className="px-6 pt-7">
        <Logo to="/dashboard" size={34} />
      </div>
      <nav className="mt-10 flex flex-1 flex-col gap-1 px-4">
        <p className="veloris-label mb-3 px-3">Workspace</p>
        {nav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-3 font-display text-[11px] font-medium uppercase tracking-wide2 transition-colors ${
                isActive ? 'bg-white text-ink' : 'text-muted hover:bg-white/5 hover:text-white'
              }`
            }
          >
            <item.icon size={16} strokeWidth={1.8} />
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-line p-4">
        <div className="mb-3 flex items-center gap-3 rounded-2xl border border-line bg-surface/70 p-3">
          <Avatar name={profile?.full_name ?? 'Member'} src={profile?.avatar_url} size={38} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">{profile?.full_name ?? 'Member'}</p>
            <p className="truncate text-xs text-muted">{profile?.email ?? ''}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-3 font-display text-[11px] font-medium uppercase tracking-wide2 text-muted transition-colors hover:bg-white/5 hover:text-white"
        >
          <LogOut size={16} strokeWidth={1.8} />
          Sign out
        </button>
      </div>
    </>
  )

  return (
    <div className="min-h-screen bg-ink lg:flex">
      <aside className="hidden w-[280px] shrink-0 flex-col border-r border-line bg-[#0d0d0d] lg:flex">
        <NavContent />
      </aside>

      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex items-center justify-between gap-4 border-b border-line/70 bg-ink/80 px-4 py-4 backdrop-blur-xl sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-line text-white lg:hidden"
            >
              <Menu size={18} />
            </button>
            <div className="hidden lg:block">
              <p className="veloris-label">Connect. Collaborate. Create.</p>
            </div>
            <div className="lg:hidden">
              <Logo to="/dashboard" size={30} showWordmark compact />
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="veloris-button-primary hidden sm:inline-flex"
          >
            <Video size={14} />
            New meeting
          </button>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">{children}</main>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div className="fixed inset-0 z-50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
            <motion.aside
              initial={{ x: -24, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -24, opacity: 0 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-y-0 left-0 flex w-[min(320px,calc(100vw-2rem))] flex-col border-r border-line bg-[#0d0d0d] shadow-panel"
            >
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
                className="absolute right-4 top-6 flex h-9 w-9 items-center justify-center rounded-xl text-muted hover:bg-white/5 hover:text-white"
              >
                <X size={18} />
              </button>
              <NavContent onNavigate={() => setMobileOpen(false)} />
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
