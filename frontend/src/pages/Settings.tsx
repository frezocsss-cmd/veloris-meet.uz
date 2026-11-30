import { FormEvent, useEffect, useState } from 'react'
import { Shield, UserRound } from 'lucide-react'
import AppShell from '@/components/AppShell'
import Avatar from '@/components/Avatar'
import Button from '@/components/Button'
import { InputField } from '@/components/Field'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'

export default function Settings() {
  const { profile, updateProfile, updatePassword } = useAuth()
  const { notify } = useToast()
  const [fullName, setFullName] = useState('')
  const [savingProfile, setSavingProfile] = useState(false)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [savingPassword, setSavingPassword] = useState(false)

  useEffect(() => {
    setFullName(profile?.full_name ?? '')
  }, [profile?.full_name])

  const saveProfile = async (event: FormEvent) => {
    event.preventDefault()
    if (!fullName.trim()) return notify('Full name is required.', 'error')
    setSavingProfile(true)
    const error = await updateProfile({ full_name: fullName.trim() })
    setSavingProfile(false)
    if (error) return notify(error, 'error')
    notify('Profile updated.', 'success')
  }

  const savePassword = async (event: FormEvent) => {
    event.preventDefault()
    if (password.length < 8) return notify('Password must be at least 8 characters.', 'error')
    if (password !== confirm) return notify('Passwords do not match.', 'error')
    setSavingPassword(true)
    const error = await updatePassword(password)
    setSavingPassword(false)
    if (error) return notify(error, 'error')
    setPassword('')
    setConfirm('')
    notify('Password updated.', 'success')
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl">
        <p className="veloris-label">Settings</p>
        <h1 className="mt-4 font-display text-4xl font-semibold tracking-tight">Account and profile</h1>
        <p className="mt-3 text-sm text-muted">Manage your identity and security for VELORIS MEET.</p>

        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <section className="veloris-panel p-6 sm:p-8">
            <div className="mb-6 flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface"><UserRound size={18} /></span>
              <div>
                <h2 className="font-display text-xl font-medium">Profile</h2>
                <p className="text-sm text-muted">Your display name appears in meetings.</p>
              </div>
            </div>
            <div className="mb-6 flex items-center gap-4">
              <Avatar name={profile?.full_name ?? 'Member'} src={profile?.avatar_url} size={56} />
              <div className="min-w-0">
                <p className="truncate font-medium text-white">{profile?.email}</p>
                <p className="text-xs text-muted">Account email is managed by Supabase Auth.</p>
              </div>
            </div>
            <form className="space-y-5" onSubmit={saveProfile}>
              <InputField label="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
              <Button type="submit" loading={savingProfile}>Save profile</Button>
            </form>
          </section>

          <section className="veloris-panel p-6 sm:p-8">
            <div className="mb-6 flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface"><Shield size={18} /></span>
              <div>
                <h2 className="font-display text-xl font-medium">Security</h2>
                <p className="text-sm text-muted">Update your password.</p>
              </div>
            </div>
            <form className="space-y-5" onSubmit={savePassword}>
              <InputField label="New password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
              <InputField label="Confirm password" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
              <Button type="submit" variant="secondary" loading={savingPassword}>Update password</Button>
            </form>
          </section>
        </div>
      </div>
    </AppShell>
  )
}
