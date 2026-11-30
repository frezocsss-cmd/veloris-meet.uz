import type { RequestHandler } from 'express'
import { getDb, getProfile } from '../db.js'
import { ApiError } from '../errors.js'
import type { AuthUser } from '../types/contracts.js'
import { asyncHandler } from '../utils/async.js'

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser
    }
  }
}

function stringOrNull(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null
}

/** Verifies the Supabase JWT on every protected route. Never trusts client IDs. */
export const requireAuth: RequestHandler = asyncHandler(async (req, _res, next) => {
  // Configuration is checked first so protected routes consistently report
  // 503 CONFIG_NOT_CONFIGURED instead of masking it behind a 401.
  const supabase = getDb()

  const header = req.header('authorization') ?? ''
  const match = /^Bearer\s+(.+)$/i.exec(header)
  if (!match?.[1]) throw ApiError.unauthorized('A Bearer access token is required.')

  const { data, error } = await supabase.auth.getUser(match[1].trim())
  if (error || !data.user) throw ApiError.unauthorized('Invalid or expired access token.')

  // Profile lookup is best-effort: the trigger may still be catching up.
  const profile = await getProfile(data.user.id).catch(() => null)
  const metadata = (data.user.user_metadata ?? {}) as Record<string, unknown>
  const email = profile?.email ?? data.user.email ?? ''
  req.user = {
    id: data.user.id,
    email,
    fullName:
      profile?.full_name ??
      stringOrNull(metadata.full_name) ??
      stringOrNull(metadata.name) ??
      email.split('@')[0] ??
      'User',
    avatarUrl: profile?.avatar_url ?? stringOrNull(metadata.avatar_url),
  }
  next()
})

/** Reads the authenticated user, throwing if the middleware was not applied. */
export function currentUser(req: { user?: AuthUser }): AuthUser {
  if (!req.user) throw ApiError.unauthorized('Authentication required.')
  return req.user
}
