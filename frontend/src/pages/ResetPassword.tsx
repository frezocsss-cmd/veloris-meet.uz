import { FormEvent, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AuthLayout from '@/components/AuthLayout'
import Button from '@/components/Button'
import { InputField } from '@/components/Field'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { supabase } from '@/lib/supabase'

export default function ResetPassword() {
  const { updatePassword } = useAuth()
  const { notify } = useToast()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const client = supabase
    if (!client) return
    let mounted = true
    // Supabase recovery links can arrive as hash tokens or a PKCE code.
    const handleRecovery = async () => {
      const params = new URLSearchParams(window.location.search)
      const code = params.get('code')
      if (code) {
        const { error: exchangeError } = await client.auth.exchangeCodeForSession(code)
        if (exchangeError && mounted) setError(exchangeError.message)
      }
      const { data } = await client.auth.getSession()
      if (mounted) setReady(Boolean(data.session))
    }
    void handleRecovery()
    const { data: listener } = client.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' || session) setReady(true)
    })
    return () => {
      mounted = false
      listener.subscription.unsubscribe()
    }
  }, [])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    if (password.length < 8) return setError('Password must be at least 8 characters.')
    if (password !== confirm) return setError('Passwords do not match.')
    setLoading(true)
    const result = await updatePassword(password)
    setLoading(false)
    if (result) return setError(result)
    notify('Password updated. Please sign in.', 'success')
    navigate('/login')
  }

  return (
    <AuthLayout
      title="Set new password"
      description="Choose a strong password to secure your VELORIS MEET account."
      footer={<Link to="/login" className="text-white transition-colors hover:text-white/80">Back to sign in</Link>}
    >
      {!ready ? (
        <div className="rounded-2xl border border-line bg-surface px-5 py-6 text-sm leading-relaxed text-muted">
          Open the password recovery link from your email on this device. If the link has expired, request a new one.
        </div>
      ) : (
        <form className="space-y-5" onSubmit={submit}>
          <InputField label="New password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          <InputField label="Confirm password" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
          {error && <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</p>}
          <Button type="submit" loading={loading} className="w-full">Update password</Button>
        </form>
      )}
    </AuthLayout>
  )
}
