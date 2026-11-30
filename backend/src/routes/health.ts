import { Router } from 'express'
import { API_VERSION } from '../config.js'

export const healthRouter = Router()

healthRouter.get('/', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'veloris-meet-api',
    time: new Date().toISOString(),
    version: API_VERSION,
  })
})
