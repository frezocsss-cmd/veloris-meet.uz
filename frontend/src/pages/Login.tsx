import { FormEvent, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import AuthLayout from '@/components/AuthLayout'
import Button from '@/components/Button'
import { InputField } from '@/components/Field'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'

/** Official multicolour Google mark, rendered inline to avoid an extra asset. */
function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  )
}

export default function Login() {
  const { signIn, configured, googleConfigured, googleLoading, googleError, signInWithGoogle, clearGoogleError } =
    useAuth()
  const { notify } = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from || '/dashboard'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    clearGoogleError()
    if (!email.trim() || !password) {
      setError('Enter your email and password.')
      return
    }
    setLoading(true)
    const authError = await signIn(email, password)
    setLoading(false)
    if (authError) {
      setError(authError)
      return
    }
    notify('Welcome back to VELORIS MEET.', 'success')
    navigate(from, { replace: true })
  }

  const handleGoogle = async () => {
    setError(null)
    clearGoogleError()
    const result = await signInWithGoogle(from)
    if (result.status === 'success') {
      notify('Welcome back to VELORIS MEET.', 'success')
      navigate(from, { replace: true })
    } else if (result.status === 'error') {
      setError(result.message)
    }
    // 'redirecting' leaves the page; the provider completes it on return.
  }

  const displayedError = error ?? googleError

  return (
    <AuthLayout
      title="Sign in"
      description="Return to your meetings, schedule, and secure collaboration space."
      footer={
        <p>
          New to VELORIS?{' '}
          <Link to="/signup" className="text-white transition-colors hover:text-white/80">
            Create an account
          </Link>
        </p>
      }
    >
      <div className="space-y-5">
        {googleConfigured && (
          <div className="space-y-5">
            <Button
              type="button"
              variant="secondary"
              className="w-full"
              loading={googleLoading}
              onClick={handleGoogle}
              disabled={!configured || loading}
            >
              {!googleLoading && <GoogleMark />}
              Google orqali kirish
            </Button>
            <div className="flex items-center gap-3">
              <span className="h-px flex-1 bg-line" />
              <span className="veloris-label">or</span>
              <span className="h-px flex-1 bg-line" />
            </div>
          </div>
        )}

        <form className="space-y-5" onSubmit={submit}>
          <InputField
            label="Email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@company.com"
            required
          />
          <InputField
            label="Password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Your password"
            required
          />
          <div className="flex justify-end">
            <Link to="/forgot-password" className="text-xs text-muted transition-colors hover:text-white">
              Forgot password?
            </Link>
          </div>
          {displayedError && (
            <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{displayedError}</p>
          )}
          {!configured && (
            <p className="rounded-xl border border-line bg-surface px-4 py-3 text-xs text-muted">
              Supabase is not configured. Add <code className="text-white">VITE_SUPABASE_URL</code> and{' '}
              <code className="text-white">VITE_SUPABASE_ANON_KEY</code>.
            </p>
          )}
          <Button type="submit" loading={loading} className="w-full" disabled={!configured}>
            Sign in
          </Button>
        </form>
      </div>
    </AuthLayout>
  )
}
