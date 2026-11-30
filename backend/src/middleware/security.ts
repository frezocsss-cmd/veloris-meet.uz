import type { RequestHandler } from 'express'
import { rateLimit } from 'express-rate-limit'
import { allowedOrigins } from '../config.js'

const origins = new Set(allowedOrigins())

/** Basic helmet-equivalent hardening without an extra dependency. */
export const securityHeaders: RequestHandler = (req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  res.setHeader('Cache-Control', 'no-store')
  const forwardedProtocol = req.header('x-forwarded-proto')
  if (req.secure || forwardedProtocol?.split(',')[0]?.trim() === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
  }
  next()
}

export const corsOriginValidator = (
  origin: string | undefined,
  callback: (error: Error | null, allow?: string | boolean) => void,
): void => {
  // Requests without an Origin (mobile apps, curl, server-to-server) are allowed;
  // browsers always send one, so this does not weaken browser protection.
  if (!origin || origins.has(origin)) {
    callback(null, true)
    return
  }
  const error = new Error('Origin not allowed by CORS.') as Error & { status: number }
  error.status = 403
  callback(error)
}

export const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 500,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: (req) => req.path === '/api/health',
  handler: (_req, res) => {
    res.status(429).json({
      error: { code: 'RATE_LIMITED', message: 'Too many requests. Please try again later.' },
    })
  },
})

/** Tight limit for credential/token exchanges such as Firebase sign-in. */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many sign-in attempts. Please wait a few minutes and try again.',
      },
    })
  },
})

export const tokenLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      error: { code: 'RATE_LIMITED', message: 'Too many token requests. Please slow down.' },
    })
  },
})
