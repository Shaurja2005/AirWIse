import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { AppError, RateLimitError, type ErrorCode } from '../../shared/errors.js';
import type { Logger } from '../logger.js';

function sendJsonError(
  res: Response,
  status: number,
  code: ErrorCode,
  message: string,
  requestId: string,
): void {
  res.status(status).json({ error: { code, message, requestId } });
}

/**
 * Central Express error handler. Maps typed AppErrors to HTTP status codes.
 * Never leaks stack traces or upstream bodies in responses.
 * @param logger - Pino logger instance.
 */
export function createErrorHandler(logger: Logger) {
  return function errorHandler(
    err: unknown,
    _req: Request,
    res: Response,
    next: NextFunction,
  ): void {
    if (res.headersSent) {
      next(err);
      return;
    }
    const requestId = (res.locals['requestId'] as string | undefined) ?? 'unknown';

    if (err instanceof RateLimitError) {
      res.setHeader('Retry-After', String(err.retryAfterS));
      sendJsonError(res, 429, err.code, err.message, requestId);
      return;
    }
    if (err instanceof AppError) {
      logger.warn({ code: err.code, status: err.status, requestId }, err.message);
      sendJsonError(res, err.status, err.code, err.message, requestId);
      return;
    }
    if (err instanceof z.ZodError) {
      logger.warn({ requestId, issues: err.issues.length }, 'Zod validation failed');
      sendJsonError(res, 400, 'VALIDATION_ERROR', 'Invalid request data.', requestId);
      return;
    }
    const bodyErr = err as { status?: number; type?: string } | null;
    if (bodyErr?.status === 413 || bodyErr?.type === 'entity.too.large') {
      sendJsonError(res, 413, 'VALIDATION_ERROR', 'Request body too large.', requestId);
      return;
    }
    logger.error({ requestId, err }, 'Unhandled error');
    sendJsonError(res, 500, 'INTERNAL', 'An unexpected error occurred.', requestId);
  };
}
