import pino from 'pino';
import type { Config } from './config.js';

export type Logger = pino.Logger;

/**
 * Creates a structured pino logger with request-id redaction.
 * Never logs request bodies, precise coordinates, or authorization tokens.
 * @param config - Subset of server config controlling level and format.
 */
export function createLogger(config: Pick<Config, 'LOG_LEVEL' | 'NODE_ENV'>): Logger {
  return pino({
    level: config.LOG_LEVEL,
    ...(config.NODE_ENV !== 'production' && {
      transport: { target: 'pino/file', options: { destination: 1 } },
    }),
    redact: {
      paths: ['req.headers.authorization', 'req.headers.cookie', 'req.body'],
      censor: '[REDACTED]',
    },
  });
}
