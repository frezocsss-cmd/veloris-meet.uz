import { motion } from 'framer-motion'
import { ArrowRight, Lock, MonitorUp, ShieldCheck, Video, Waves } from 'lucide-react'
import { Link } from 'react-router-dom'
import Logo from '@/components/Logo'
import { useAuth } from '@/hooks/useAuth'

const ease = [0.22, 1, 0.36, 1] as const

const features = [
  { icon: Video, title: 'Real-time video', description: 'Live camera and microphone streaming powered by LiveKit WebRTC.' },
  { icon: MonitorUp, title: 'Screen sharing', description: 'Present work clearly with one-click screen sharing and host controls.' },
  { icon: Lock, title: 'Secure by design', description: 'Supabase authentication, protected routes, and server-issued meeting tokens.' },
  { icon: Waves, title: 'Responsive meetings', description: 'A refined meeting experience across desktop, tablet, and mobile.' },
]

export default function Landing() {
  const { user } = useAuth()
  return (
    <div className="min-h-screen bg-ink text-white">
      <header className="fixed inset-x-0 top-0 z-40 border-b border-line/60 bg-ink/75 backdrop-blur-xl">
        <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-5 sm:px-8">
          <Logo />
          <div className="flex items-center gap-3">
            {user ? (
              <Link to="/dashboard" className="veloris-button-primary">Open dashboard</Link>
            ) : (
              <>
                <Link to="/login" className="veloris-button-ghost hidden sm:inline-flex">Sign in</Link>
                <Link to="/signup" className="veloris-button-primary">Get started</Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="relative overflow-hidden pt-[76px]">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute left-1/2 top-0 h-[36rem] w-[36rem] -translate-x-1/2 rounded-full bg-white/[0.035] blur-3xl" />
          <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.018)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.018)_1px,transparent_1px)] bg-[size:80px_80px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_72%)]" />
        </div>

        <section className="relative mx-auto max-w-7xl px-5 pb-20 pt-20 sm:px-8 sm:pb-28 sm:pt-28 lg:pt-32">
          <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease }} className="veloris-label">
            Premium video conferencing
          </motion.p>
          <motion.h1
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.05, ease }}
            className="mt-6 max-w-5xl font-display text-[clamp(3rem,8vw,7rem)] font-semibold leading-[0.92] tracking-[-0.05em] text-balance"
          >
            Connect. Collaborate. <span className="text-white/55">Create.</span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.12, ease }}
            className="mt-8 max-w-2xl text-base leading-relaxed text-muted sm:text-lg"
          >
            VELORIS MEET is a secure, real-time meeting platform built for focused teams. Real video, real audio, real collaboration — wrapped in a refined European software aesthetic.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.18, ease }}
            className="mt-10 flex flex-wrap gap-4"
          >
            <Link to={user ? '/dashboard' : '/signup'} className="veloris-button-primary">
              {user ? 'Go to dashboard' : 'Create free account'} <ArrowRight size={15} />
            </Link>
            <Link to={user ? '/dashboard' : '/login'} className="veloris-button-secondary">
              {user ? 'Schedule meeting' : 'Sign in'}
            </Link>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.25, ease }}
            className="mt-16 rounded-3xl border border-line bg-card/60 p-3 shadow-panel backdrop-blur-xl sm:p-4"
          >
            <div className="rounded-[1.25rem] border border-line/70 bg-[#0c0c0c] p-4 sm:p-6">
              <div className="mb-4 flex items-center justify-between border-b border-line/60 pb-4">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
                  <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
                  <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
                </div>
                <p className="font-display text-[10px] uppercase tracking-ultra text-muted">veloris meet / live room</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {['Alex Morgan', 'Sofia Laurent', 'You'].map((name, i) => (
                  <div key={name} className="relative aspect-video overflow-hidden rounded-2xl border border-line bg-gradient-to-br from-[#252525] to-[#121212]">
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.08),transparent_55%)]" />
                    <div className="absolute bottom-3 left-3 rounded-lg border border-white/10 bg-black/45 px-2.5 py-1.5 font-display text-[10px] uppercase tracking-wide2 text-white backdrop-blur-md">
                      {name}
                    </div>
                    {i === 2 && <div className="absolute right-3 top-3 rounded-lg bg-white px-2 py-1 font-display text-[9px] uppercase tracking-wide2 text-ink">Host</div>}
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </section>

        <section className="mx-auto max-w-7xl px-5 pb-24 sm:px-8">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {features.map((feature, index) => (
              <motion.article
                key={feature.title}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-80px' }}
                transition={{ duration: 0.55, delay: index * 0.06, ease }}
                className="veloris-panel p-6"
              >
                <span className="mb-5 flex h-11 w-11 items-center justify-center rounded-2xl border border-line bg-surface text-white">
                  <feature.icon size={19} strokeWidth={1.5} />
                </span>
                <h2 className="font-display text-lg font-medium">{feature.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">{feature.description}</p>
              </motion.article>
            ))}
          </div>
        </section>

        <footer className="border-t border-line/60 px-5 py-8 sm:px-8">
          <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <Logo size={30} compact />
            <p className="flex items-center gap-2 text-xs text-muted"><ShieldCheck size={14} /> Secure meetings. Real connections.</p>
          </div>
        </footer>
      </main>
    </div>
  )
}
