import { Router } from 'express'
import { API_VERSION } from '../config.js'

export const healthRouter = Router()

healthRouter.get('/', (_req, res) => {
  // Explicit no-store: health responses must never be cached by proxies.
  res.setHeader('Cache-Control', 'no-store, max-age=0')
  res.status(200).json({
    status: 'ok',
    service: 'veloris-meet-api',
    time: new Date().toISOString(),
    uptime: Math.round(process.uptime()),
    version: API_VERSION,
  })
})
