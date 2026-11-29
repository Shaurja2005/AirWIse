import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

/**
 * Attaches a unique request id to res.locals and the X-Request-Id response header.
 * Uses crypto.randomUUID for uniqueness.
 */
export function requestIdMiddleware(_req: Request, res: Response, next: NextFunction): void {
  const id = randomUUID();
  res.locals['requestId'] = id;
  res.setHeader('X-Request-Id', id);
  next();
}
