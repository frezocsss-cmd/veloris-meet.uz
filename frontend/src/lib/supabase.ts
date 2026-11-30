import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { config, isAuthConfigured } from './config'

/**
 * A single Supabase client for the browser. The anon key is safe to expose;
 * all privileged work happens in the backend with the service role key.
 * When credentials are missing the client is null and the UI shows a setup
 * screen instead of pretending authentication works.
 */
export const supabase: SupabaseClient | null = isAuthConfigured
  ? createClient(config.supabaseUrl, config.supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null

export function authHeaders(): Record<string, string> {
  return {}
}
