import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { AppError, RateLimitError } from '../../shared/errors.js';
import type { Logger } from '../logger.js';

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
      res.status(429).json({ error: { code: err.code, message: err.message, requestId } });
      return;
    }

    if (err instanceof AppError) {
      logger.warn({ code: err.code, status: err.status, requestId }, err.message);
      res.status(err.status).json({ error: { code: err.code, message: err.message, requestId } });
      return;
    }

    if (err instanceof z.ZodError) {
      logger.warn({ requestId, issues: err.issues.length }, 'Zod validation failed');
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid request data.',
          requestId,
        },
      });
      return;
    }

    const bodyErr = err as { status?: number; type?: string } | null;
    if (bodyErr?.status === 413 || bodyErr?.type === 'entity.too.large') {
      res.status(413).json({
        error: { code: 'VALIDATION_ERROR', message: 'Request body too large.', requestId },
      });
      return;
    }

    logger.error({ requestId, err }, 'Unhandled error');
    res.status(500).json({
      error: { code: 'INTERNAL', message: 'An unexpected error occurred.', requestId },
    });
  };
}
