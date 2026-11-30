import { cert, getApps, initializeApp, type App } from 'firebase-admin/app'
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth'
import { env } from './config.js'
import { ApiError } from './errors.js'

const APP_NAME = 'veloris-meet'

/** Identity proven by a verified Firebase ID token. */
export interface FirebaseIdentity {
  uid: string
  email: string
  name: string
  picture: string | null
  provider: string
}

function normalizedPrivateKey(value: string | undefined): string {
  let key = value?.trim() ?? ''
  if (
    (key.startsWith('"') && key.endsWith('"')) ||
    (key.startsWith("'") && key.endsWith("'"))
  ) {
    key = key.slice(1, -1)
  }
  return key.replace(/\\n/g, '\n')
}

function credentials(): { projectId: string; clientEmail: string; privateKey: string } {
  const projectId = env.FIREBASE_PROJECT_ID?.trim() ?? ''
  const clientEmail = env.FIREBASE_CLIENT_EMAIL?.trim() ?? ''
  const privateKey = normalizedPrivateKey(env.FIREBASE_PRIVATE_KEY)

  if (!projectId || !clientEmail || !privateKey) {
    throw new ApiError(
      503,
      'FIREBASE_NOT_CONFIGURED',
      'Google sign-in is not configured on the server.',
    )
  }

  return { projectId, clientEmail, privateKey }
}

let firebaseApp: App | null = null
function getFirebaseApp(): App {
  const { projectId, clientEmail, privateKey } = credentials()

  if (!firebaseApp) {
    firebaseApp =
      getApps().find((candidate) => candidate.name === APP_NAME) ??
      initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) }, APP_NAME)
  }

  return firebaseApp
}

function stringOrNull(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null
}

function verificationError(error: unknown): ApiError {
  const code =
    typeof (error as { code?: unknown })?.code === 'string'
      ? (error as { code: string }).code
      : ''

  switch (code) {
    case 'auth/id-token-expired':
      return ApiError.unauthorized('Your Google sign-in expired. Please sign in again.')
    case 'auth/id-token-revoked':
      return ApiError.unauthorized('Your Google sign-in was revoked. Please sign in again.')
    case 'auth/argument-error':
    case 'auth/invalid-id-token':
    case 'auth/invalid-credential':
      return ApiError.unauthorized('Invalid Google credential. Please sign in again.')
    case 'auth/project-not-found':
    case 'app/invalid-credential':
    case 'auth/certificate-fetch-failed':
      return new ApiError(
        503,
        'FIREBASE_UNAVAILABLE',
        'Google sign-in is temporarily unavailable. Please try again later.',
      )
    default:
      return ApiError.unauthorized('Google sign-in could not be verified. Please try again.')
  }
}

/**
 * Verifies a Firebase ID token with revocation checking enabled and returns
 * only the claims the backend relies on. The raw token is never logged or
 * persisted.
 */
export async function verifyFirebaseIdToken(idToken: string): Promise<FirebaseIdentity> {
  // Resolve configuration outside the try block so a missing service account
  // surfaces as 503 FIREBASE_NOT_CONFIGURED instead of being misread as an
  // invalid token.
  const app = getFirebaseApp()

  let decoded: DecodedIdToken
  try {
    decoded = await getAuth(app).verifyIdToken(idToken, true)
  } catch (error) {
    throw verificationError(error)
  }

  if (!decoded.email || decoded.email_verified !== true) {
    throw ApiError.unauthorized('Google did not provide a verified email address.')
  }

  const provider = decoded.firebase?.sign_in_provider ?? ''
  if (provider !== 'google.com') {
    throw ApiError.unauthorized('Only Google sign-in is supported for this endpoint.')
  }

  return {
    uid: decoded.uid,
    email: decoded.email.trim().toLowerCase(),
    name: stringOrNull(decoded.name) ?? decoded.email.split('@')[0] ?? 'User',
    picture: stringOrNull(decoded.picture),
    provider,
  }
}
