import { z } from 'zod';

const configSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(8080),
  LOG_LEVEL: z.enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal']).default('info'),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().min(1).default('gemini-2.0-flash'),
  GEMINI_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(12000),
  GEMINI_MAX_OUTPUT_TOKENS: z.coerce.number().int().min(100).max(8192).default(1200),
  OPEN_METEO_TIMEOUT_MS: z.coerce.number().int().min(1000).max(30000).default(5000),
  AIR_CACHE_TTL_S: z.coerce.number().int().min(10).max(3600).default(600),
  PLAN_CACHE_TTL_S: z.coerce.number().int().min(10).max(7200).default(1800),
  CACHE_MAX_ENTRIES: z.coerce.number().int().min(1).max(10000).default(500),
  RATE_LIMIT_API_PER_MIN: z.coerce.number().int().min(1).max(1000).default(60),
  RATE_LIMIT_LLM_PER_MIN: z.coerce.number().int().min(1).max(100).default(10),
});

export type Config = z.infer<typeof configSchema>;

/**
 * Parse and validate the server configuration from environment variables.
 * Throws at boot with a clear message if any required value is missing or invalid.
 * Never prints secret values in error messages.
 * @param env - Raw environment variables object.
 */
export function parseConfig(env: NodeJS.ProcessEnv): Config {
  const result = configSchema.safeParse(env);
  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `  ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Configuration error — fix these environment variables:\n${issues}`);
  }
  return result.data;
}
