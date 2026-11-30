import cors from 'cors'
import express from 'express'
import { errorHandler, notFoundHandler } from './middleware/error.js'
import { corsOriginValidator, globalLimiter, securityHeaders } from './middleware/security.js'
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
  app.use(express.json({ limit: '1mb' }))
  app.use(express.urlencoded({ extended: false, limit: '1mb' }))
  app.use(globalLimiter)

  app.use('/api/health', healthRouter)
  app.use('/api/meetings', meetingsRouter)
  app.use('/api/livekit', livekitRouter)

  app.use(notFoundHandler)
  app.use(errorHandler)
  return app
}

export default createApp()
