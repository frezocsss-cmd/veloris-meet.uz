import { FormEvent, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AuthLayout from '@/components/AuthLayout'
import Button from '@/components/Button'
import { InputField } from '@/components/Field'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'

export default function Signup() {
  const { signUp, configured } = useAuth()
  const { notify } = useToast()
  const navigate = useNavigate()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    if (!fullName.trim()) return setError('Enter your full name.')
    if (password.length < 8) return setError('Password must be at least 8 characters.')
    if (password !== confirm) return setError('Passwords do not match.')

    setLoading(true)
    const result = await signUp(email, password, fullName)
    setLoading(false)
    if (result.error) return setError(result.error)

    if (result.needsConfirmation) {
      notify('Account created. Check your email to confirm your address.', 'success')
      navigate('/login')
      return
    }
    notify('Account created. Welcome to VELORIS MEET.', 'success')
    navigate('/dashboard')
  }

  return (
    <AuthLayout
      title="Create account"
      description="Build a secure meeting space for your team with VELORIS MEET."
      footer={
        <p>
          Already have an account?{' '}
          <Link to="/login" className="text-white transition-colors hover:text-white/80">
            Sign in
          </Link>
        </p>
      }
    >
      <form className="space-y-5" onSubmit={submit}>
        <InputField label="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Your name" required />
        <InputField label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" required />
        <InputField label="Password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" required />
        <InputField label="Confirm password" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Repeat password" required />
        {error && <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</p>}
        <Button type="submit" loading={loading} className="w-full" disabled={!configured}>
          Create account
        </Button>
      </form>
    </AuthLayout>
  )
}
