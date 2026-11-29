/** Test app factory — uses fakes for all external dependencies. */
import { createApp } from '../../src/server/app.js';
import { MemoryCache } from '../../src/server/adapters/memoryCache.js';
import { SystemClock } from '../../src/server/adapters/systemClock.js';
import { NullLlmClient } from '../../src/server/adapters/gemini.js';
import { AirQualityService } from '../../src/server/services/airQualityService.js';
import { PlanService } from '../../src/server/services/planService.js';
import { ChatService } from '../../src/server/services/chatService.js';
import { pino } from 'pino';
import type { AirQualityProvider } from '../../src/server/adapters/openMeteo.js';
import type { AirSnapshot, GeoResult } from '../../src/shared/types.js';
import type { Config } from '../../src/server/config.js';
import { DELHI_MODERATE } from '../fixtures/airSnapshots.js';

/** Fake provider that returns a fixed snapshot. */
class FakeAirProvider implements AirQualityProvider {
  async fetchSnapshot(_lat: number, _lon: number, _signal: AbortSignal): Promise<AirSnapshot> {
    return DELHI_MODERATE;
  }
  async geocode(_q: string, _signal: AbortSignal): Promise<GeoResult[]> {
    return [
      {
        id: 1,
        name: 'Delhi',
        admin1: 'Delhi',
        country: 'India',
        countryCode: 'IN',
        lat: 28.6,
        lon: 77.2,
        timezone: 'Asia/Kolkata',
      },
    ];
  }
}

/** Minimal valid config for tests. */
const TEST_CONFIG: Config = {
  NODE_ENV: 'test',
  PORT: 0,
  LOG_LEVEL: 'warn',
  GEMINI_API_KEY: '',
  GEMINI_MODEL: 'gemini-flash',
  GEMINI_TIMEOUT_MS: 5000,
  GEMINI_MAX_OUTPUT_TOKENS: 512,
  OPEN_METEO_TIMEOUT_MS: 5000,
  AIR_CACHE_TTL_S: 60,
  PLAN_CACHE_TTL_S: 60,
  CACHE_MAX_ENTRIES: 10,
  RATE_LIMIT_API_PER_MIN: 1000,
  RATE_LIMIT_LLM_PER_MIN: 1000,
};

/**
 * Creates an Express app wired to fake providers for testing.
 * No network calls are made.
 */
export function createTestApp() {
  const logger = pino({ level: 'silent' });
  const clock = new SystemClock();
  const airProvider = new FakeAirProvider();
  const llm = new NullLlmClient();

  const airCache = new MemoryCache<AirSnapshot>({ max: 10, ttlMs: 60_000, clock });
  const planCache = new MemoryCache({ max: 10, ttlMs: 60_000, clock });

  const airService = new AirQualityService(airProvider, airCache, logger);
  const planService = new PlanService(airService, llm, planCache, logger, TEST_CONFIG, clock);
  const chatService = new ChatService(llm, logger, TEST_CONFIG);

  return createApp({
    airService,
    planService,
    chatService,
    airProvider,
    config: TEST_CONFIG,
    logger,
    airCache,
  });
}
