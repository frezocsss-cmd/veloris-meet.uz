import { FormEvent, useState } from 'react'
import { Link } from 'react-router-dom'
import AuthLayout from '@/components/AuthLayout'
import Button from '@/components/Button'
import { InputField } from '@/components/Field'
import { useAuth } from '@/hooks/useAuth'

export default function ForgotPassword() {
  const { sendPasswordReset, configured } = useAuth()
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    setLoading(true)
    const result = await sendPasswordReset(email)
    setLoading(false)
    if (result) return setError(result)
    setSent(true)
  }

  return (
    <AuthLayout
      title="Reset password"
      description="We'll send a secure password reset link to your email address."
      footer={
        <Link to="/login" className="text-white transition-colors hover:text-white/80">
          Back to sign in
        </Link>
      }
    >
      {sent ? (
        <div className="rounded-2xl border border-line bg-surface px-5 py-6 text-sm leading-relaxed text-muted">
          If an account exists for <span className="text-white">{email}</span>, a reset link has been sent. Open the link to set a new password.
        </div>
      ) : (
        <form className="space-y-5" onSubmit={submit}>
          <InputField label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" required />
          {error && <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</p>}
          <Button type="submit" loading={loading} className="w-full" disabled={!configured}>
            Send reset link
          </Button>
        </form>
      )}
    </AuthLayout>
  )
}
