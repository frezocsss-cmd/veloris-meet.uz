import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js'
import { Router } from 'express'
import { env, requireEnv } from '../config.js'
import { getDb, getProfile } from '../db.js'
import { ApiError } from '../errors.js'
import { verifyFirebaseIdToken, type FirebaseIdentity } from '../firebase.js'
import { authLimiter } from '../middleware/security.js'
import { validateBody } from '../middleware/validate.js'
import type { FirebaseAuthBody, FirebaseSessionResponse } from '../types/contracts.js'
import type { Database } from '../types/database.js'
import { asyncHandler } from '../utils/async.js'
import { firebaseAuthSchema } from '../utils/schemas.js'

export const authRouter = Router()

/** Anon client used only to exchange a one-time magic-link token for a session. */
let anonClient: SupabaseClient<Database> | null = null

function getAnonClient(): SupabaseClient<Database> {
  requireEnv(['SUPABASE_URL', 'SUPABASE_ANON_KEY'])
  if (!anonClient) {
    anonClient = createClient<Database>(
      env.SUPABASE_URL as string,
      env.SUPABASE_ANON_KEY as string,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
          detectSessionInUrl: false,
        },
      },
    )
  }
  return anonClient
}

function stringOrNull(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null
}

// ---------------------------------------------------------------------------
// Firebase UID mapping (migration 004). The table is server-only; if it has
// not been applied yet, Google sign-in still works through verified email
// matching, just without durable UID mapping.
// ---------------------------------------------------------------------------

let identityTableAvailable: boolean | null = null

function isMissingIdentityTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false
  const code = error.code ?? ''
  const message = (error.message ?? '').toLowerCase()
  return code === '42P01' || code === 'PGRST205' || message.includes('firebase_identities')
}

async function hasIdentityTable(): Promise<boolean> {
  if (identityTableAvailable !== null) return identityTableAvailable

  const { error } = await getDb().from('firebase_identities').select('firebase_uid').limit(1)
  if (error && !isMissingIdentityTable(error)) {
    throw new Error(`Database query failed: ${error.message}`)
  }

  identityTableAvailable = !error
  if (!identityTableAvailable) {
    console.warn(
      '[api] firebase_identities table is missing. Apply database/migrations/004_firebase_auth.sql for durable Firebase UID mapping.',
    )
  }
  return identityTableAvailable
}

async function findUserIdByFirebaseUid(uid: string): Promise<string | null> {
  if (!(await hasIdentityTable())) return null

  const { data, error } = await getDb()
    .from('firebase_identities')
    .select('user_id')
    .eq('firebase_uid', uid)
    .maybeSingle()

  if (error) {
    if (isMissingIdentityTable(error)) {
      identityTableAvailable = false
      return null
    }
    throw new Error(`Database query failed: ${error.message}`)
  }
  return data?.user_id ?? null
}

async function linkFirebaseIdentity(uid: string, userId: string): Promise<void> {
  if (!(await hasIdentityTable())) return

  // The UID is the primary key. If a concurrent request already linked it,
  // keep the existing mapping instead of overwriting it.
  const { error } = await getDb()
    .from('firebase_identities')
    .upsert(
      { firebase_uid: uid, user_id: userId },
      { onConflict: 'firebase_uid', ignoreDuplicates: true },
    )

  if (error) {
    if (isMissingIdentityTable(error)) {
      identityTableAvailable = false
      return
    }
    throw new Error(`Database query failed: ${error.message}`)
  }
}

// ---------------------------------------------------------------------------
// Supabase account bridging
// ---------------------------------------------------------------------------

interface MagicLink {
  hashedToken: string
  user: User
}

interface ResolvedAccount {
  userId: string
  user: User
  link?: MagicLink
}

function isAlreadyRegistered(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false
  const code = (error.code ?? '').toLowerCase()
  return (
    code === 'email_exists' ||
    code === 'user_already_exists' ||
    /already(?: been)? registered|already exists/i.test(error.message ?? '')
  )
}

async function findProfileByEmail(email: string) {
  const { data, error } = await getDb()
    .from('profiles')
    .select('*')
    .eq('email', email.toLowerCase())
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle()

  if (error) throw new Error(`Database query failed: ${error.message}`)
  return data
}

async function getAuthUser(userId: string): Promise<User> {
  const { data, error } = await getDb().auth.admin.getUserById(userId)
  if (error || !data.user) {
    throw new ApiError(
      502,
      'AUTH_BRIDGE_FAILED',
      'Your account could not be loaded. Please try again.',
    )
  }
  return data.user
}

async function createMagicLink(email: string): Promise<MagicLink> {
  const { data, error } = await getDb().auth.admin.generateLink({
    type: 'magiclink',
    email,
  })

  if (error || !data.user || !data.properties?.hashed_token) {
    throw new ApiError(
      502,
      'AUTH_BRIDGE_FAILED',
      'Google sign-in could not be completed. Please try again.',
    )
  }

  return { hashedToken: data.properties.hashed_token, user: data.user }
}

/**
 * Finds the Supabase account for this Firebase identity, creating one only
 * when neither the Firebase UID mapping nor a verified-email profile exists.
 */
async function resolveAccount(identity: FirebaseIdentity): Promise<ResolvedAccount> {
  const mappedUserId = await findUserIdByFirebaseUid(identity.uid)
  if (mappedUserId) {
    return { userId: mappedUserId, user: await getAuthUser(mappedUserId) }
  }

  const profile = await findProfileByEmail(identity.email)
  if (profile) {
    // Supabase's magic-link verification confirms an unverified account and
    // clears any password set before confirmation, so linking here cannot let
    // someone who merely registered the address keep password access.
    return { userId: profile.id, user: await getAuthUser(profile.id) }
  }

  const { data, error } = await getDb().auth.admin.createUser({
    email: identity.email,
    email_confirm: true,
    user_metadata: {
      full_name: identity.name,
      name: identity.name,
      ...(identity.picture ? { avatar_url: identity.picture } : {}),
    },
    app_metadata: { firebase_uid: identity.uid },
  })

  if (!error && data.user) {
    return { userId: data.user.id, user: data.user }
  }

  // A concurrent request or an older account may already own this email even
  // though no profile row was found. Let generateLink resolve that user.
  if (isAlreadyRegistered(error)) {
    const link = await createMagicLink(identity.email)
    return { userId: link.user.id, user: link.user, link }
  }

  throw new ApiError(
    502,
    'AUTH_BRIDGE_FAILED',
    'Could not create your account. Please try again.',
  )
}

/** Preserves user-edited profile values while filling in Google data once. */
async function syncUserMetadata(user: User, identity: FirebaseIdentity): Promise<void> {
  const metadata = (user.user_metadata ?? {}) as Record<string, unknown>
  const existingName = stringOrNull(metadata.full_name) ?? stringOrNull(metadata.name)
  const existingAvatar = stringOrNull(metadata.avatar_url)

  const nextMetadata: Record<string, unknown> = {
    ...metadata,
    full_name: existingName ?? identity.name,
    name: stringOrNull(metadata.name) ?? identity.name,
  }
  if (!existingAvatar && identity.picture) nextMetadata.avatar_url = identity.picture

  const appMetadata = {
    ...(user.app_metadata ?? {}),
    firebase_uid: identity.uid,
  }

  const { error } = await getDb().auth.admin.updateUserById(user.id, {
    user_metadata: nextMetadata,
    app_metadata: appMetadata,
  })

  if (error) {
    throw new ApiError(
      502,
      'AUTH_BRIDGE_FAILED',
      'Your account could not be updated. Please try again.',
    )
  }
}

async function syncProfile(user: User, identity: FirebaseIdentity): Promise<void> {
  const existing = await getProfile(user.id).catch(() => null)
  const metadata = (user.user_metadata ?? {}) as Record<string, unknown>

  const fullName =
    stringOrNull(existing?.full_name) ??
    stringOrNull(metadata.full_name) ??
    stringOrNull(metadata.name) ??
    identity.name

  const avatarUrl =
    existing?.avatar_url ??
    stringOrNull(metadata.avatar_url) ??
    identity.picture

  const values: Database['public']['Tables']['profiles']['Insert'] = {
    id: user.id,
    email: (user.email ?? identity.email).toLowerCase(),
    full_name: fullName,
    avatar_url: avatarUrl,
  }

  const { error } = await getDb().from('profiles').upsert(values, { onConflict: 'id' })
  if (error) throw new Error(`Database query failed: ${error.message}`)
}

async function sessionFromMagicLink(hashedToken: string): Promise<FirebaseSessionResponse> {
  const { data, error } = await getAnonClient().auth.verifyOtp({
    token_hash: hashedToken,
    type: 'magiclink',
  })

  if (error || !data.session) {
    throw new ApiError(
      502,
      'AUTH_BRIDGE_FAILED',
      'Google sign-in could not be completed. Please try again.',
    )
  }

  const session = data.session
  return {
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    expires_at:
      session.expires_at ?? Math.floor(Date.now() / 1000) + session.expires_in,
    expires_in: session.expires_in,
    token_type: session.token_type,
  }
}

/**
 * Exchanges a verified Firebase Google ID token for a real Supabase session.
 * Existing email/password accounts with the same verified email are linked,
 * not duplicated. Protected API routes keep using the Supabase JWT.
 */
authRouter.post(
  '/firebase',
  authLimiter,
  validateBody(firebaseAuthSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as FirebaseAuthBody
    const identity = await verifyFirebaseIdToken(body.idToken)
    const account = await resolveAccount(identity)

    await syncUserMetadata(account.user, identity)
    await syncProfile(account.user, identity)

    const link =
      account.link ??
      (await createMagicLink(account.user.email ?? identity.email))

    const session = await sessionFromMagicLink(link.hashedToken)
    await linkFirebaseIdentity(identity.uid, account.userId)

    res.status(200).json(session)
  }),
)
