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

interface ApiOptions extends Omit<RequestInit, 'body'> {
  body?: unknown
  /** Skip attaching the Supabase access token (only used for public endpoints). */
  anonymous?: boolean
}

export async function apiFetch<T>(path: string, options: ApiOptions = {}): Promise<T> {
  if (!config.apiUrl) {
    throw new ApiError(503, 'CONFIG_NOT_CONFIGURED', 'The API URL is not configured. Set VITE_API_URL.')
  }

  const { body, anonymous, headers, ...rest } = options
  const requestHeaders = new Headers(headers)

  if (!(body instanceof FormData) && body !== undefined) {
    requestHeaders.set('Content-Type', 'application/json')
  }

  if (!anonymous && supabase) {
    const { data } = await supabase.auth.getSession()
    const token = data.session?.access_token
    if (token) requestHeaders.set('Authorization', `Bearer ${token}`)
  }

  let response: Response
  try {
    response = await fetch(`${config.apiUrl}${path}`, {
      ...rest,
      headers: requestHeaders,
      body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Unable to reach the VELORIS MEET server. Check your connection.')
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
  if (error instanceof ApiError) return error.message
  if (error instanceof Error) return error.message
  return 'Something went wrong. Please try again.'
}
