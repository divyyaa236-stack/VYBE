export class AppError extends Error {
  constructor(statusCode, code, message, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function notFoundHandler(req, res) {
  res.status(404).json({
    ok: false,
    error: {
      code: 'NOT_FOUND',
      message: `API endpoint ${req.method} ${req.originalUrl} not found.`,
    },
  });
}

export function errorHandler(err, req, res, _next) {
  const status = err.statusCode || 500;
  const code = err.code || (status >= 500 ? 'INTERNAL_ERROR' : 'BAD_REQUEST');
  const safeMessage =
    status >= 500
      ? 'An unexpected server error occurred. Please try again.'
      : err.message || 'Invalid request.';

  // Log server-side error safely without printing authorization headers or secrets
  if (status >= 500) {
    console.error(`[VYBE API ERROR] ${req.method} ${req.originalUrl} ->`, err.message);
  }

  res.status(status).json({
    ok: false,
    error: {
      code,
      message: safeMessage,
      ...(err.details ? { details: err.details } : {}),
    },
  });
}
