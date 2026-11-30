import type { RequestHandler } from 'express'
import { ZodError, type ZodTypeAny } from 'zod'
import { ApiError } from '../errors.js'

function validationError(error: ZodError): ApiError {
  const message = error.issues
    .map((issue) => `${issue.path.length > 0 ? issue.path.join('.') : 'request'}: ${issue.message}`)
    .join('; ')
  return new ApiError(400, 'VALIDATION_ERROR', message || 'Invalid request.')
}

function parse<T extends ZodTypeAny>(schema: T, value: unknown): unknown {
  const result = schema.safeParse(value)
  if (!result.success) throw validationError(result.error)
  return result.data
}

/** Validates and normalizes `req.body` (synchronous throw is caught by next). */
export function validateBody(schema: ZodTypeAny): RequestHandler {
  return (req, _res, next) => {
    try {
      req.body = parse(schema, req.body)
      next()
    } catch (error) {
      next(error)
    }
  }
}

export function validateParams(schema: ZodTypeAny): RequestHandler {
  return (req, _res, next) => {
    try {
      Object.assign(req.params, parse(schema, req.params))
      next()
    } catch (error) {
      next(error)
    }
  }
}

export function validateQuery(schema: ZodTypeAny): RequestHandler {
  return (req, _res, next) => {
    try {
      Object.assign(req.query, parse(schema, req.query))
      next()
    } catch (error) {
      next(error)
    }
  }
}
