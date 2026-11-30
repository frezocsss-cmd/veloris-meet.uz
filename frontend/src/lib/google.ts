import type { Auth, UserCredential } from 'firebase/auth'
import type { FirebaseSessionResponse } from '@shared/types'
import { apiFetch, errorMessage } from './api'
import { supabase } from './supabase'

export type GoogleResult =
  | { status: 'success' }
  | { status: 'redirecting' }
  | { status: 'idle' }
  | { status: 'error'; message: string }

const REDIRECT_MARKER = 'veloris:google-redirect'
const REDIRECT_TARGET = 'veloris:google-redirect-target'

/**
 * Firebase is loaded on demand so the public landing/login shell does not pay
 * for the SDK up front. The module promise is cached for the session.
 */
type FirebaseAuthModule = typeof import('firebase/auth')
let authModulePromise: Promise<FirebaseAuthModule> | null = null

function loadAuthModule(): Promise<FirebaseAuthModule> {
  if (!authModulePromise) authModulePromise = import('firebase/auth')
  return authModulePromise
}

async function prepareAuth(): Promise<Auth | null> {
  const { prepareFirebaseAuth } = await import('./firebase')
  return prepareFirebaseAuth()
}

function createProvider(GoogleAuthProvider: FirebaseAuthModule['GoogleAuthProvider']) {
  const instance = new GoogleAuthProvider()
  // Always let the user pick the account, which avoids silently reusing a
  // different Google session on shared devices.
  instance.setCustomParameters({ prompt: 'select_account' })
  return instance
}

function firebaseCode(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code
  return typeof code === 'string' ? code : ''
}

/** Maps Firebase Auth failures to actionable, non-secret messages. */
export function googleErrorMessage(error: unknown): string {
  switch (firebaseCode(error)) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Google sign-in was cancelled.'
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized for Google sign-in. Add it to Firebase Authentication → Authorized domains.'
    case 'auth/operation-not-allowed':
      return 'Google sign-in is not enabled for this Firebase project.'
    case 'auth/account-exists-with-different-credential':
      return 'An account with this email already exists with a different sign-in method.'
    case 'auth/user-disabled':
      return 'This account has been disabled.'
    case 'auth/network-request-failed':
      return 'Network error while contacting Google. Check your connection and try again.'
    case 'auth/too-many-requests':
      return 'Too many sign-in attempts. Please wait a moment and try again.'
    default:
      return errorMessage(error)
  }
}

function markRedirect(target: string): void {
  try {
    sessionStorage.setItem(REDIRECT_MARKER, '1')
    sessionStorage.setItem(REDIRECT_TARGET, target || '/dashboard')
  } catch {
    // Storage can be unavailable in private modes; the redirect simply falls
    // back to the dashboard after completion.
  }
}

export function hasGoogleRedirectMarker(): boolean {
  try {
    return sessionStorage.getItem(REDIRECT_MARKER) === '1'
  } catch {
    return false
  }
}

export function googleRedirectTarget(): string {
  try {
    return sessionStorage.getItem(REDIRECT_TARGET) || '/dashboard'
  } catch {
    return '/dashboard'
  }
}

export function clearGoogleRedirectMarker(): void {
  try {
    sessionStorage.removeItem(REDIRECT_MARKER)
    sessionStorage.removeItem(REDIRECT_TARGET)
  } catch {
    // Ignore; a stale marker is harmless once no redirect is pending.
  }
}

/**
 * Sends the Firebase ID token to the backend, which verifies it and returns a
 * real Supabase session. The Supabase client then owns the session, so existing
 * API calls, RLS, and LiveKit token issuance keep working unchanged.
 */
async function exchangeFirebaseSession(credential: UserCredential): Promise<void> {
  if (!supabase) throw new Error('Supabase authentication is not configured.')

  const idToken = await credential.user.getIdToken()
  const session = await apiFetch<FirebaseSessionResponse>('/api/auth/firebase', {
    method: 'POST',
    body: { idToken },
    anonymous: true,
  })

  const { error } = await supabase.auth.setSession({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
  })
  if (error) throw error
}

/** Exchanges a credential, then drops the Firebase client session. */
async function finish(credential: UserCredential, auth: Auth): Promise<GoogleResult> {
  try {
    await exchangeFirebaseSession(credential)
    return { status: 'success' }
  } finally {
    // The app session now lives in Supabase. Keeping a Firebase session would
    // only create a second source of truth; best-effort cleanup is enough.
    const { signOut } = await loadAuthModule()
    await signOut(auth).catch(() => undefined)
  }
}

function shouldFallbackToRedirect(error: unknown): boolean {
  const code = firebaseCode(error)
  return (
    code === 'auth/popup-blocked' ||
    code === 'auth/operation-not-supported-in-this-environment' ||
    code === 'auth/web-storage-unsupported'
  )
}

/**
 * Starts Google sign-in with a popup and falls back to a redirect when the
 * browser blocks popups or does not support them.
 */
export async function signInWithGoogle(redirectTarget = '/dashboard'): Promise<GoogleResult> {
  const auth = await prepareAuth()
  if (!auth) {
    return {
      status: 'error',
      message: 'Google sign-in is not configured. Add the VITE_FIREBASE_* environment variables.',
    }
  }

  const firebase = await loadAuthModule()

  try {
    const credential = await firebase.signInWithPopup(auth, createProvider(firebase.GoogleAuthProvider))
    return await finish(credential, auth)
  } catch (error) {
    if (firebaseCode(error) === 'auth/account-exists-with-different-credential') {
      return { status: 'error', message: googleErrorMessage(error) }
    }
    if (!shouldFallbackToRedirect(error)) {
      return { status: 'error', message: googleErrorMessage(error) }
    }

    try {
      markRedirect(redirectTarget)
      await firebase.signInWithRedirect(auth, createProvider(firebase.GoogleAuthProvider))
      return { status: 'redirecting' }
    } catch (redirectError) {
      clearGoogleRedirectMarker()
      return { status: 'error', message: googleErrorMessage(redirectError) }
    }
  }
}

let redirectPromise: Promise<GoogleResult> | null = null

/**
 * Completes a redirect sign-in after the page reloads. The promise is cached so
 * React StrictMode's double effect and repeated mounts cannot exchange the same
 * one-time credential twice.
 */
export function completeGoogleRedirect(): Promise<GoogleResult> {
  if (!redirectPromise) {
    redirectPromise = (async (): Promise<GoogleResult> => {
      const auth = await prepareAuth()
      if (!auth) {
        return {
          status: 'error',
          message: 'Google sign-in is not configured. Add the VITE_FIREBASE_* environment variables.',
        }
      }

      try {
        const { getRedirectResult } = await loadAuthModule()
        const credential = await getRedirectResult(auth)
        if (!credential) return { status: 'idle' }
        return await finish(credential, auth)
      } catch (error) {
        return { status: 'error', message: googleErrorMessage(error) }
      }
    })()
  }
  return redirectPromise
}

/** Clears any Firebase client session on logout (Supabase is cleared separately). */
export async function signOutGoogle(): Promise<void> {
  const { getFirebaseAuth } = await import('./firebase')
  const auth = getFirebaseAuth()
  if (!auth) return
  const { signOut } = await loadAuthModule()
  await signOut(auth).catch(() => undefined)
}
