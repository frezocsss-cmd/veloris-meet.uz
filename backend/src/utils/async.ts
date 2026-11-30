import type { NextFunction, Request, RequestHandler, Response } from 'express'

/** Wraps async handlers so rejected promises reach the central error handler. */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next)
  }
}
