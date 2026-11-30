import dotenv from 'dotenv'
import { ApiError } from './errors.js'

// Loaded here (before any module reads process.env) so ESM import hoisting
// cannot bypass configuration.
dotenv.config()

export const API_VERSION = '1.0.0'

export const env = {
  PORT: process.env.PORT,
  FRONTEND_URL: process.env.FRONTEND_URL,
  SUPABASE_URL: process.env.SUPABASE_URL,
  SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY,
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  LIVEKIT_URL: process.env.LIVEKIT_URL,
  LIVEKIT_API_KEY: process.env.LIVEKIT_API_KEY,
  LIVEKIT_API_SECRET: process.env.LIVEKIT_API_SECRET,
  // Firebase Admin is optional: when these are absent, Google sign-in reports
  // 503 FIREBASE_NOT_CONFIGURED while email/password auth keeps working.
  FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID,
  FIREBASE_CLIENT_EMAIL: process.env.FIREBASE_CLIENT_EMAIL,
  FIREBASE_PRIVATE_KEY: process.env.FIREBASE_PRIVATE_KEY,
} as const

export type EnvKey = keyof typeof env

export const REQUIRED_ENV_KEYS: readonly EnvKey[] = [
  'PORT',
  'FRONTEND_URL',
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'LIVEKIT_URL',
  'LIVEKIT_API_KEY',
  'LIVEKIT_API_SECRET',
]

/** Names only — never log values. */
export function missingEnvKeys(keys: readonly EnvKey[] = REQUIRED_ENV_KEYS): EnvKey[] {
  return keys.filter((key) => {
    const value = env[key]
    return typeof value !== 'string' || value.trim().length === 0
  })
}

export function requireEnv(keys: readonly EnvKey[]): Record<string, string> {
  const missing = missingEnvKeys(keys)
  if (missing.length > 0) {
    throw new ApiError(
      503,
      'CONFIG_NOT_CONFIGURED',
      `Required environment configuration is missing: ${missing.join(', ')}.`,
    )
  }
  const result: Record<string, string> = {}
  for (const key of keys) {
    const value = env[key]
    if (typeof value === 'string') result[key] = value
  }
  return result
}

export function resolvePort(): number {
  const raw = env.PORT?.trim()
  const parsed = raw ? Number(raw) : 3001
  return Number.isInteger(parsed) && parsed > 0 && parsed < 65536 ? parsed : 3001
}

/**
 * CORS origins: configured frontend(s) plus the local dev server. Only exact
 * origins. `FRONTEND_URL` may contain a single origin or a comma-separated list
 * (useful for a production Vercel domain plus preview deployments).
 */
export function allowedOrigins(): string[] {
  const origins = ['http://localhost:5173', 'http://127.0.0.1:5173']
  const configured = env.FRONTEND_URL ?? ''
  for (const entry of configured.split(',')) {
    const origin = entry.trim().replace(/\/$/, '')
    if (origin) origins.push(origin)
  }
  return [...new Set(origins)]
}
