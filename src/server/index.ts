import { parseConfig } from './config.js';
import { createLogger } from './logger.js';
import { createApp } from './app.js';
import { OpenMeteoProvider } from './adapters/openMeteo.js';
import { GeminiClient, NullLlmClient } from './adapters/gemini.js';
import { MemoryCache } from './adapters/memoryCache.js';
import { SystemClock } from './adapters/systemClock.js';
import { AirQualityService } from './services/airQualityService.js';
import { PlanService } from './services/planService.js';
import { ChatService } from './services/chatService.js';
import { MS_PER_SECOND } from '../shared/constants.js';
import type { AirSnapshot } from '../shared/types.js';
import type { PlanResponse } from '../shared/types.js';

try {
  process.loadEnvFile?.();
} catch {
  // .env is optional (e.g. in Docker, CI, or Cloud Run)
}

const config = parseConfig(process.env);
const logger = createLogger(config);
const clock = new SystemClock();

const airProvider = new OpenMeteoProvider({ timeoutMs: config.OPEN_METEO_TIMEOUT_MS });
const airCache = new MemoryCache<AirSnapshot>({
  max: config.CACHE_MAX_ENTRIES,
  ttlMs: config.AIR_CACHE_TTL_S * MS_PER_SECOND,
  clock,
});

const llmClient = config.GEMINI_API_KEY
  ? new GeminiClient({
      apiKey: config.GEMINI_API_KEY,
      model: config.GEMINI_MODEL,
      timeoutMs: config.GEMINI_TIMEOUT_MS,
    })
  : new NullLlmClient();

if (!config.GEMINI_API_KEY) {
  logger.warn('GEMINI_API_KEY not set — using rules-based fallback for all plans');
}

const planCache = new MemoryCache<PlanResponse>({
  max: config.CACHE_MAX_ENTRIES,
  ttlMs: config.PLAN_CACHE_TTL_S * MS_PER_SECOND,
  clock,
});
const airService = new AirQualityService(airProvider, airCache, logger, clock);
const planService = new PlanService(airService, llmClient, planCache, logger, config, clock);
const chatService = new ChatService(llmClient, logger, config);

export const app = createApp({
  airService,
  planService,
  chatService,
  airProvider,
  config,
  logger,
  airCache,
});

if (process.env['VERCEL'] !== '1') {
  app.listen(config.PORT, () => {
    const url = `http://localhost:${config.PORT}`;
    logger.info({ port: config.PORT, env: config.NODE_ENV, url }, 'AirWise server started');
    if (config.NODE_ENV !== 'production') {
      process.stdout.write(`\n  ➜  Local: ${url}\n\n`);
    }
  });
}

export default app;
