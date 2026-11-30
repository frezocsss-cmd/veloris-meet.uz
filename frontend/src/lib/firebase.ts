import { initializeApp, type FirebaseApp } from 'firebase/app'
import { browserLocalPersistence, getAuth, setPersistence, type Auth } from 'firebase/auth'
import { config, isGoogleConfigured } from './config'

/**
 * Browser-side Firebase app for Google sign-in only. The public web config is
 * safe to ship; privileged work happens on the backend with the service
 * account. When the config is incomplete, no app is created and Google sign-in
 * stays hidden instead of failing at runtime.
 */
let firebaseApp: FirebaseApp | null = null
let firebaseAuth: Auth | null = null

export function getFirebaseAuth(): Auth | null {
  if (!isGoogleConfigured) return null
  if (!firebaseApp) {
    firebaseApp = initializeApp({
      apiKey: config.firebase.apiKey,
      authDomain: config.firebase.authDomain,
      projectId: config.firebase.projectId,
      appId: config.firebase.appId,
      ...(config.firebase.storageBucket ? { storageBucket: config.firebase.storageBucket } : {}),
      ...(config.firebase.messagingSenderId ? { messagingSenderId: config.firebase.messagingSenderId } : {}),
    })
    firebaseAuth = getAuth(firebaseApp)
  }
  return firebaseAuth
}

/**
 * Persist the Firebase session locally so a redirect sign-in can complete after
 * the page reloads. Supabase remains the source of truth for the app session.
 */
export async function prepareFirebaseAuth(): Promise<Auth | null> {
  const auth = getFirebaseAuth()
  if (!auth) return null
  try {
    await setPersistence(auth, browserLocalPersistence)
  } catch {
    // Persistence is best-effort; popup sign-in still works without it.
  }
  return auth
}
