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
// Railway (and most PaaS providers) route traffic to 0.0.0.0, not localhost.
// Explicitly binding avoids IPv6-only or loopback-only listeners that cause
// "connect: connection refused" healthcheck failures.
const host = process.env.HOST?.trim() || '0.0.0.0'

const server = app.listen(port, host, () => {
  const address = server.address()
  const bound = typeof address === 'object' && address ? `${address.address}:${address.port}` : `${host}:${port}`
  console.log(`[api] VELORIS MEET API listening on ${bound}`)
  console.log(`[api] healthcheck: http://127.0.0.1:${port}/api/health`)
})

server.on('error', (error: NodeJS.ErrnoException) => {
  console.error(`[api] failed to start on ${host}:${port}: ${error.code ?? ''} ${error.message}`)
  process.exit(1)
})

// Keep-alive values above typical reverse-proxy idle timeouts.
server.keepAliveTimeout = 65_000
server.headersTimeout = 66_000

function shutdown(signal: string): void {
  console.log(`[api] received ${signal}, shutting down`)
  server.close(() => {
    process.exit(0)
  })
  // Do not hang forever if a connection stays open.
  setTimeout(() => process.exit(1), 10_000).unref()
}

process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))
