import { FormEvent, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import AuthLayout from '@/components/AuthLayout'
import Button from '@/components/Button'
import { InputField } from '@/components/Field'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'

export default function Login() {
  const { signIn, configured } = useAuth()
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
        {error && <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</p>}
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
    </AuthLayout>
  )
}
