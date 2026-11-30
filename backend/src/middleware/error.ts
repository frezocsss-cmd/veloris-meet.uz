import type { ErrorRequestHandler, RequestHandler } from 'express'
import { ZodError } from 'zod'
import { ApiError } from '../errors.js'

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new ApiError(404, 'NOT_FOUND', `Route ${req.method} ${req.path} was not found.`))
}

interface HttpLikeError extends Error {
  type?: string
  status?: number
  statusCode?: number
}

export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error)
    return
  }

  let responseError: ApiError

  if (error instanceof ApiError) {
    responseError = error
  } else if (error instanceof ZodError) {
    const message = error.issues
      .map((issue) => `${issue.path.join('.') || 'request'}: ${issue.message}`)
      .join('; ')
    responseError = new ApiError(400, 'VALIDATION_ERROR', message || 'Invalid request.')
  } else {
    const candidate = error as HttpLikeError
    if (candidate?.type === 'entity.parse.failed' || candidate instanceof SyntaxError) {
      responseError = new ApiError(400, 'INVALID_JSON', 'Request body must be valid JSON.')
    } else if (candidate?.type === 'entity.too.large') {
      responseError = new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large.')
    } else if (
      typeof candidate?.status === 'number' &&
      candidate.status >= 400 &&
      candidate.status < 500
    ) {
      responseError = new ApiError(candidate.status, 'BAD_REQUEST', candidate.message || 'Bad request.')
    } else {
      // Log the message only — never log request bodies or secrets.
      console.error('[api] unhandled error:', candidate?.message ?? 'unknown error')
      responseError = new ApiError(500, 'INTERNAL_ERROR', 'An unexpected error occurred.')
    }
  }

  if (responseError.status >= 500) {
    console.error(`[api] ${responseError.code}: ${responseError.message}`)
  }

  res.status(responseError.status).json({
    error: { code: responseError.code, message: responseError.message },
  })
}
