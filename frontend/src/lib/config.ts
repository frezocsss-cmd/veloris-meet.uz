const clean = (value: string | undefined) => (value ?? '').trim().replace(/\/+$/, '')

/**
 * Public production API. It is used only when `VITE_API_URL` is not provided
 * at build time (for example a Vercel project without the variable set), so a
 * production build still reaches the real Railway backend instead of showing a
 * configuration error. Set `VITE_API_URL` to override it.
 */
const PRODUCTION_API_URL = 'https://veloris-meetuz-production.up.railway.app'

const apiUrl = clean(import.meta.env.VITE_API_URL) || (import.meta.env.PROD ? PRODUCTION_API_URL : '')

export const config = {
  apiUrl,
  supabaseUrl: clean(import.meta.env.VITE_SUPABASE_URL),
  supabaseAnonKey: clean(import.meta.env.VITE_SUPABASE_ANON_KEY),
  livekitUrl: clean(import.meta.env.VITE_LIVEKIT_URL),
  firebase: {
    apiKey: clean(import.meta.env.VITE_FIREBASE_API_KEY),
    authDomain: clean(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN),
    projectId: clean(import.meta.env.VITE_FIREBASE_PROJECT_ID),
    appId: clean(import.meta.env.VITE_FIREBASE_APP_ID),
    storageBucket: clean(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET),
    messagingSenderId: clean(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID),
  },
}

export const isAuthConfigured = Boolean(config.supabaseUrl && config.supabaseAnonKey)
export const isApiConfigured = Boolean(config.apiUrl)

/**
 * Google sign-in needs a complete public Firebase web config. The backend must
 * also have the matching service account, which cannot be detected here.
 */
export const isGoogleConfigured = Boolean(
  config.firebase.apiKey && config.firebase.authDomain && config.firebase.projectId && config.firebase.appId,
)

/** Human-readable list of variables that still need to be supplied. */
export const missingFrontendVars = [
  !config.supabaseUrl && 'VITE_SUPABASE_URL',
  !config.supabaseAnonKey && 'VITE_SUPABASE_ANON_KEY',
  !config.apiUrl && 'VITE_API_URL',
  !config.livekitUrl && 'VITE_LIVEKIT_URL',
].filter((item): item is string => Boolean(item))
