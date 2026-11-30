const clean = (value: string | undefined) => (value ?? '').trim().replace(/\/+$/, '')

export const config = {
  apiUrl: clean(import.meta.env.VITE_API_URL),
  supabaseUrl: clean(import.meta.env.VITE_SUPABASE_URL),
  supabaseAnonKey: clean(import.meta.env.VITE_SUPABASE_ANON_KEY),
  livekitUrl: clean(import.meta.env.VITE_LIVEKIT_URL),
}

export const isAuthConfigured = Boolean(config.supabaseUrl && config.supabaseAnonKey)
export const isApiConfigured = Boolean(config.apiUrl)

/** Human-readable list of variables that still need to be supplied. */
export const missingFrontendVars = [
  !config.supabaseUrl && 'VITE_SUPABASE_URL',
  !config.supabaseAnonKey && 'VITE_SUPABASE_ANON_KEY',
  !config.apiUrl && 'VITE_API_URL',
  !config.livekitUrl && 'VITE_LIVEKIT_URL',
].filter((item): item is string => Boolean(item))
