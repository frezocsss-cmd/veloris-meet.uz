import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import type { Profile } from '@/types'
import { supabase } from '@/lib/supabase'
import { isAuthConfigured } from '@/lib/config'

interface AuthContextValue {
  user: User | null
  profile: Profile | null
  loading: boolean
  configured: boolean
  signIn: (email: string, password: string) => Promise<string | null>
  signUp: (email: string, password: string, fullName: string) => Promise<{ error: string | null; needsConfirmation: boolean }>
  signOut: () => Promise<void>
  sendPasswordReset: (email: string) => Promise<string | null>
  updatePassword: (password: string) => Promise<string | null>
  updateProfile: (patch: { full_name?: string; avatar_url?: string | null }) => Promise<string | null>
  refreshProfile: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(isAuthConfigured)

  const readProfile = useCallback(async (currentUser: User | null) => {
    if (!supabase || !currentUser) {
      setProfile(null)
      return
    }

    const fallback: Profile = {
      id: currentUser.id,
      email: currentUser.email ?? '',
      full_name: String(currentUser.user_metadata?.full_name ?? currentUser.email?.split('@')[0] ?? 'Member'),
      avatar_url: typeof currentUser.user_metadata?.avatar_url === 'string' ? currentUser.user_metadata.avatar_url : null,
      created_at: currentUser.created_at,
      updated_at: currentUser.updated_at ?? currentUser.created_at,
    }

    const { data, error } = await supabase.from('profiles').select('*').eq('id', currentUser.id).maybeSingle()

    if (error || !data) {
      // The auth trigger normally creates the row; this covers older accounts.
      const { data: upserted } = await supabase
        .from('profiles')
        .upsert({ id: fallback.id, email: fallback.email, full_name: fallback.full_name })
        .select('*')
        .maybeSingle()
      setProfile(upserted ?? fallback)
      return
    }

    setProfile({ ...fallback, ...data })
  }, [])

  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return
    }

    let cancelled = false
    supabase.auth.getSession().then(({ data }) => {
      if (cancelled) return
      setUser(data.session?.user ?? null)
      void readProfile(data.session?.user ?? null).finally(() => {
        if (!cancelled) setLoading(false)
      })
    })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      void readProfile(session?.user ?? null)
      setLoading(false)
    })

    return () => {
      cancelled = true
      listener.subscription.unsubscribe()
    }
  }, [readProfile])

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) return 'Authentication is not configured. Add your Supabase credentials.'
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    return error?.message ?? null
  }, [])

  const signUp = useCallback(async (email: string, password: string, fullName: string) => {
    if (!supabase) return { error: 'Authentication is not configured. Add your Supabase credentials.', needsConfirmation: false }
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { full_name: fullName.trim() },
        emailRedirectTo: `${window.location.origin}/reset-password`,
      },
    })
    return { error: error?.message ?? null, needsConfirmation: Boolean(data.user && !data.session) }
  }, [])

  const signOut = useCallback(async () => {
    if (!supabase) return
    await supabase.auth.signOut()
    setUser(null)
    setProfile(null)
  }, [])

  const sendPasswordReset = useCallback(async (email: string) => {
    if (!supabase) return 'Authentication is not configured. Add your Supabase credentials.'
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    return error?.message ?? null
  }, [])

  const updatePassword = useCallback(async (password: string) => {
    if (!supabase) return 'Authentication is not configured. Add your Supabase credentials.'
    const { error } = await supabase.auth.updateUser({ password })
    return error?.message ?? null
  }, [])

  const updateProfile = useCallback(
    async (patch: { full_name?: string; avatar_url?: string | null }) => {
      if (!supabase || !user) return 'You must be signed in.'
      const { error } = await supabase
        .from('profiles')
        .update({ ...patch, updated_at: new Date().toISOString() })
        .eq('id', user.id)
      if (error) return error.message
      if (patch.full_name) {
        await supabase.auth.updateUser({ data: { full_name: patch.full_name } })
      }
      await readProfile(user)
      return null
    },
    [readProfile, user],
  )

  const refreshProfile = useCallback(async () => {
    await readProfile(user)
  }, [readProfile, user])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      loading,
      configured: isAuthConfigured,
      signIn,
      signUp,
      signOut,
      sendPasswordReset,
      updatePassword,
      updateProfile,
      refreshProfile,
    }),
    [user, profile, loading, signIn, signUp, signOut, sendPasswordReset, updatePassword, updateProfile, refreshProfile],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
