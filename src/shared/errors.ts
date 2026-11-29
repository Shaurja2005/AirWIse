/**
 * Typed errors mapped to HTTP responses in one handler.
 * Messages are safe to show to users; they never include stacks or upstream bodies.
 */

export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'UPSTREAM_UNAVAILABLE'
  | 'RATE_LIMITED'
  | 'LLM_ERROR'
  | 'INTERNAL';

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;

  constructor(code: ErrorCode, status: number, message: string) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.status = status;
  }
}

/** Input failed schema or range checks. HTTP 400. */
export class ValidationError extends AppError {
  constructor(message = 'Check the values you entered and try again.') {
    super('VALIDATION_ERROR', 400, message);
  }
}

/** Allow-listed upstream call failed. HTTP 503. */
export class UpstreamError extends AppError {
  constructor(message = 'Air-quality data is unavailable right now.') {
    super('UPSTREAM_UNAVAILABLE', 503, message);
  }
}

/** Caller exceeded a rate limit. HTTP 429. */
export class RateLimitError extends AppError {
  readonly retryAfterS: number;

  constructor(retryAfterS = 60) {
    super('RATE_LIMITED', 429, 'Too many requests. Please wait and try again.');
    this.retryAfterS = retryAfterS;
  }
}

/** Model call failed, was blocked, or returned nothing usable. */
export class LlmError extends AppError {
  readonly outcome: 'timeout' | 'invalid' | 'blocked' | 'unavailable';

  constructor(outcome: LlmError['outcome'], message = 'The assistant is unavailable.') {
    super('LLM_ERROR', 503, message);
    this.outcome = outcome;
  }
}

/** Gemini key missing. Plan service turns this into the rules fallback. */
export class LlmUnavailable extends LlmError {
  constructor() {
    super('unavailable', 'The assistant is not configured.');
    this.name = 'LlmUnavailable';
  }
}
