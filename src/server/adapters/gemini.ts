import { ApiError, GoogleGenAI, type GenerateContentConfig } from '@google/genai';
import { LlmError, LlmUnavailable } from '../../shared/errors.js';

export interface LlmRequest {
  system: string;
  user: string;
  schema?: Record<string, unknown>;
  maxOutputTokens: number;
  signal: AbortSignal;
  temperature?: number;
}

export interface LlmClient {
  generateJson(req: LlmRequest): Promise<unknown>;
  generateText(req: LlmRequest): Promise<string>;
}

export type GenerateContentFn = (params: {
  model: string;
  contents: Array<{ role: string; parts: Array<{ text: string }> }>;
  config: GenerateContentConfig;
}) => Promise<{ text?: string }>;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const RETRY_DELAY_MS = 300;

/**
 * Gemini API adapter. Uses `application/json` response mode for structured output.
 * Retries once on 429 or 5xx with backoff. Never logs prompts or completions.
 */
export class GeminiClient implements LlmClient {
  private readonly generate: GenerateContentFn;
  private readonly model: string;
  private readonly timeoutMs: number;
  private readonly retryDelayMs: number;

  constructor(opts: {
    apiKey: string;
    model: string;
    timeoutMs: number;
    generateFn?: GenerateContentFn;
    retryDelayMs?: number;
  }) {
    if (opts.generateFn) {
      this.generate = opts.generateFn;
    } else {
      const ai = new GoogleGenAI({ apiKey: opts.apiKey });
      this.generate = (p) => ai.models.generateContent(p);
    }
    this.model = opts.model;
    this.timeoutMs = opts.timeoutMs;
    this.retryDelayMs = opts.retryDelayMs ?? RETRY_DELAY_MS;
  }

  /**
   * Generates a JSON object from the model using structured output mode.
   * @param req - Prompt request with system, user, schema, and config.
   */
  async generateJson(req: LlmRequest): Promise<unknown> {
    const hasSchema = req.schema && Object.keys(req.schema).length > 0;
    const config: GenerateContentConfig = {
      systemInstruction: req.system,
      responseMimeType: 'application/json',
      ...(hasSchema ? { responseJsonSchema: req.schema } : {}),
      maxOutputTokens: req.maxOutputTokens,
      temperature: req.temperature ?? 0.3,
    };

    const response = await this.callWithRetry(req, config);
    const text = response.text;
    if (!text) throw new LlmError('blocked', 'Model returned an empty response.');
    try {
      return JSON.parse(text) as unknown;
    } catch {
      throw new LlmError('invalid', 'Model returned non-JSON in JSON mode.');
    }
  }

  /**
   * Generates a plain-text response from the model.
   * @param req - Prompt request with system and user messages.
   */
  async generateText(req: LlmRequest): Promise<string> {
    const config: GenerateContentConfig = {
      systemInstruction: req.system,
      maxOutputTokens: req.maxOutputTokens,
      temperature: req.temperature ?? 0.4,
    };

    const response = await this.callWithRetry(req, config);
    const text = response.text;
    if (!text) throw new LlmError('blocked', 'Model returned an empty response.');
    return text;
  }

  private async callWithRetry(
    req: LlmRequest,
    config: GenerateContentConfig,
  ): Promise<{ text?: string }> {
    const run = () =>
      this.generate({
        model: this.model,
        contents: [{ role: 'user', parts: [{ text: req.user }] }],
        config,
      });

    try {
      return await this.withTimeout(run, req.signal);
    } catch (err: unknown) {
      if (req.signal.aborted || !isRetryable(err)) throw mapError(err);
      await delay(this.retryDelayMs);
      try {
        return await this.withTimeout(run, req.signal);
      } catch (retryErr: unknown) {
        throw mapError(retryErr);
      }
    }
  }

  private async withTimeout<T>(fn: () => Promise<T>, signal: AbortSignal): Promise<T> {
    const timeout = AbortSignal.timeout(this.timeoutMs);
    const race = AbortSignal.any([signal, timeout]);
    return Promise.race([
      fn(),
      new Promise<never>((_, reject) => {
        race.addEventListener(
          'abort',
          () => reject(new LlmError('timeout', 'Gemini request timed out.')),
          { once: true },
        );
      }),
    ]);
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof LlmError) return err.outcome === 'timeout';
  if (err instanceof ApiError) return RETRYABLE_STATUS.has(err.status);
  const status = (err as { status?: number } | null)?.status;
  return typeof status === 'number' && RETRYABLE_STATUS.has(status);
}

function mapError(err: unknown): LlmError {
  if (err instanceof LlmError) return err;
  const msg = err instanceof Error ? err.message : 'Unknown Gemini error';
  return new LlmError('invalid', msg);
}

function delay(ms: number): Promise<void> {
  return ms <= 0 ? Promise.resolve() : new Promise((r) => setTimeout(r, ms));
}

/**
 * Null LLM client for use when no API key is configured.
 * Always throws LlmUnavailable so callers fall back to the rules-based plan.
 */
export class NullLlmClient implements LlmClient {
  async generateJson(_req: LlmRequest): Promise<unknown> {
    throw new LlmUnavailable();
  }

  async generateText(_req: LlmRequest): Promise<string> {
    throw new LlmUnavailable();
  }
}

/**
 * Creates either a real GeminiClient or a NullLlmClient depending on whether a key is configured.
 * @param opts - Config options.
 */
export function createLlmClient(opts: {
  apiKey: string;
  model: string;
  timeoutMs: number;
}): LlmClient {
  if (!opts.apiKey) return new NullLlmClient();
  return new GeminiClient(opts);
}
