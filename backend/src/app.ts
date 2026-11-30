import cors from 'cors'
import express from 'express'
import { errorHandler, notFoundHandler } from './middleware/error.js'
import { corsOriginValidator, globalLimiter, securityHeaders } from './middleware/security.js'
import { authRouter } from './routes/auth.js'
import { healthRouter } from './routes/health.js'
import { livekitRouter } from './routes/livekit.js'
import { meetingsRouter } from './routes/meetings.js'

export function createApp(): express.Express {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', 1)

  app.use(securityHeaders)
  app.use(
    cors({
      origin: corsOriginValidator,
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      maxAge: 600,
    }),
  )

  // Health endpoints are mounted before body parsers and rate limiting so that
  // platform probes always get a fast, dependency-free 200 response.
  app.get('/', (_req, res) => {
    res.status(200).json({
      service: 'veloris-meet-api',
      status: 'ok',
      health: '/api/health',
    })
  })
  app.use('/api/health', healthRouter)
  app.use('/health', healthRouter)

  app.use(express.json({ limit: '1mb' }))
  app.use(express.urlencoded({ extended: false, limit: '1mb' }))
  app.use(globalLimiter)

  // Mounted after JSON parsing and the global limiter; the route applies its
  // own stricter limiter for credential exchanges.
  app.use('/api/auth', authRouter)
  app.use('/api/meetings', meetingsRouter)
  app.use('/api/livekit', livekitRouter)

  app.use(notFoundHandler)
  app.use(errorHandler)
  return app
}

export default createApp()
