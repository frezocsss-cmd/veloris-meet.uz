import { AlertTriangle } from 'lucide-react'
import Logo from './Logo'

/** Shown instead of a fake working app when credentials are absent. */
export default function SetupRequired({ missing }: { missing: string[] }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-ink px-5 py-16">
      <div className="w-full max-w-xl">
        <Logo />
        <div className="veloris-panel mt-10 p-8 sm:p-10">
          <span className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl border border-line bg-surface text-white">
            <AlertTriangle size={20} strokeWidth={1.5} />
          </span>
          <h1 className="font-display text-3xl font-semibold tracking-tight">Configuration required</h1>
          <p className="mt-4 text-sm leading-relaxed text-muted">
            VELORIS MEET is a live application. Add the credentials below to <code className="text-white">frontend/.env</code>{' '}
            and <code className="text-white">backend/.env</code>, then restart the dev servers. No features are simulated.
          </p>
          <ul className="mt-6 flex flex-wrap gap-2">
            {missing.map((name) => (
              <li key={name} className="rounded-lg border border-line bg-surface px-3 py-2 font-mono text-xs text-white">
                {name}
              </li>
            ))}
          </ul>
          <p className="mt-6 text-xs leading-relaxed text-muted">
            See <code className="text-white">DEPLOYMENT.md</code> for the exact Supabase, LiveKit and Railway setup steps.
          </p>
        </div>
      </div>
    </div>
  )
}
