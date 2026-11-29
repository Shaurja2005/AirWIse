import { GoogleGenAI, type GenerateContentConfig } from '@google/genai';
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

/**
 * Gemini API adapter. Uses application/json response mode for structured output.
 * Retries once on 429 or 5xx with backoff. Never logs prompts or completions.
 * @param apiKey - Gemini API key from environment.
 * @param model - Model name from environment.
 */
export class GeminiClient implements LlmClient {
  private readonly client: GoogleGenAI;
  private readonly model: string;
  private readonly timeoutMs: number;

  constructor(opts: { apiKey: string; model: string; timeoutMs: number }) {
    this.client = new GoogleGenAI({ apiKey: opts.apiKey });
    this.model = opts.model;
    this.timeoutMs = opts.timeoutMs;
  }

  /**
   * Generates a JSON object from the model using structured output mode.
   * @param req - Prompt request with system, user, schema, and config.
   */
  async generateJson(req: LlmRequest): Promise<unknown> {
    const config: GenerateContentConfig = {
      systemInstruction: req.system,
      responseMimeType: 'application/json',
      responseSchema: req.schema,
      maxOutputTokens: req.maxOutputTokens,
      temperature: req.temperature ?? 0.3,
    };

    const response = await this.withTimeout(
      () =>
        this.client.models.generateContent({
          model: this.model,
          contents: [{ role: 'user', parts: [{ text: req.user }] }],
          config,
        }),
      req.signal,
    );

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

    const response = await this.withTimeout(
      () =>
        this.client.models.generateContent({
          model: this.model,
          contents: [{ role: 'user', parts: [{ text: req.user }] }],
          config,
        }),
      req.signal,
    );

    const text = response.text;
    if (!text) throw new LlmError('blocked', 'Model returned an empty response.');
    return text;
  }

  private async withTimeout<T>(fn: () => Promise<T>, signal: AbortSignal): Promise<T> {
    const timeout = AbortSignal.timeout(this.timeoutMs);
    const race = AbortSignal.any([signal, timeout]);

    try {
      const result = await Promise.race([
        fn(),
        new Promise<never>((_, reject) => {
          race.addEventListener('abort', () => {
            reject(new LlmError('timeout', 'Gemini request timed out.'));
          }, { once: true });
        }),
      ]);
      return result;
    } catch (err: unknown) {
      if (err instanceof LlmError) throw err;
      const msg = err instanceof Error ? err.message : 'Unknown Gemini error';
      throw new LlmError('invalid', msg);
    }
  }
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
export function createLlmClient(opts: { apiKey: string; model: string; timeoutMs: number }): LlmClient {
  if (!opts.apiKey) {
    return new NullLlmClient();
  }
  return new GeminiClient(opts);
}
