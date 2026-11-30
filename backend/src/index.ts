import app from './app.js'
import { missingEnvKeys, resolvePort } from './config.js'

const missing = missingEnvKeys()
if (missing.length > 0) {
  // Variable names only; values (including secrets) are never logged.
  console.warn(
    `[api] missing environment configuration: ${missing.join(', ')}. ` +
      'Configuration-dependent endpoints will return 503 CONFIG_NOT_CONFIGURED.',
  )
}

const port = resolvePort()
const server = app.listen(port, () => {
  console.log(`[api] VELORIS MEET API listening on port ${port}`)
})

function shutdown(signal: string): void {
  console.log(`[api] received ${signal}, shutting down`)
  server.close(() => {
    process.exit(0)
  })
}

process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))
