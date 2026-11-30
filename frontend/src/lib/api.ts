import type { ApiErrorBody } from '@shared/types'
import { config } from './config'
import { supabase } from './supabase'

export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

interface ApiOptions extends Omit<RequestInit, 'body' | 'signal'> {
  body?: unknown
  /** Skip attaching the Supabase access token (only used for public endpoints). */
  anonymous?: boolean
  /** Optional caller signal, combined with the built-in request timeout. */
  signal?: AbortSignal
}

/** Upper bound for a single API request so the UI never hangs forever. */
const REQUEST_TIMEOUT_MS = 20_000

export async function apiFetch<T>(path: string, options: ApiOptions = {}): Promise<T> {
  if (!config.apiUrl) {
    throw new ApiError(503, 'CONFIG_NOT_CONFIGURED', 'The API URL is not configured. Set VITE_API_URL.')
  }

  const { body, anonymous, headers, signal, ...rest } = options
  const requestHeaders = new Headers(headers)

  if (!(body instanceof FormData) && body !== undefined) {
    requestHeaders.set('Content-Type', 'application/json')
  }

  if (!anonymous && supabase) {
    const { data } = await supabase.auth.getSession()
    const token = data.session?.access_token
    if (token) requestHeaders.set('Authorization', `Bearer ${token}`)
  }

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  const forwardAbort = () => controller.abort()
  signal?.addEventListener('abort', forwardAbort)

  let response: Response
  try {
    response = await fetch(`${config.apiUrl}${path}`, {
      ...rest,
      headers: requestHeaders,
      signal: controller.signal,
      body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
    })
  } catch {
    if (!signal?.aborted && controller.signal.aborted) {
      throw new ApiError(0, 'TIMEOUT', 'The server took too long to respond. Please try again.')
    }
    throw new ApiError(0, 'NETWORK_ERROR', 'Unable to reach the VELORIS MEET server. Check your connection.')
  } finally {
    clearTimeout(timeoutId)
    signal?.removeEventListener('abort', forwardAbort)
  }

  const text = await response.text()
  let payload: unknown = null
  if (text) {
    try {
      payload = JSON.parse(text)
    } catch {
      payload = null
    }
  }

  if (!response.ok) {
    const error = (payload as ApiErrorBody | null)?.error
    throw new ApiError(
      response.status,
      error?.code ?? 'REQUEST_FAILED',
      error?.message ?? `Request failed with status ${response.status}.`,
    )
  }

  return payload as T
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'NETWORK_ERROR':
        return 'Cannot reach the VELORIS MEET server. Check your internet connection and try again.'
      case 'TIMEOUT':
        return 'The server took too long to respond. Please try again.'
      case 'CONFIG_NOT_CONFIGURED':
        return 'This app is not connected to the API. Set VITE_API_URL in the deployment environment.'
      default:
        return error.message
    }
  }
  if (error instanceof Error) return error.message
  return 'Something went wrong. Please try again.'
}
