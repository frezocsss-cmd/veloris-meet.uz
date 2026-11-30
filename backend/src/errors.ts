/** Application error carrying a stable public code and HTTP status. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    Object.setPrototypeOf(this, ApiError.prototype)
  }

  static notFound(message = 'Resource not found.', code = 'NOT_FOUND'): ApiError {
    return new ApiError(404, code, message)
  }

  static forbidden(message = 'You do not have permission to perform this action.'): ApiError {
    return new ApiError(403, 'FORBIDDEN', message)
  }

  static unauthorized(message = 'Authentication required.'): ApiError {
    return new ApiError(401, 'UNAUTHORIZED', message)
  }

  static conflict(code: string, message: string): ApiError {
    return new ApiError(409, code, message)
  }
}
