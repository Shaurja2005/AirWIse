import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { requestIdMiddleware } from './middleware/requestId.js';
import { applySecurityMiddleware } from './middleware/security.js';
import { createErrorHandler } from './middleware/errorHandler.js';
import { createHealthRouter } from './routes/health.js';
import { createGeocodeRouter } from './routes/geocode.js';
import { createAirRouter } from './routes/air.js';
import { createPlanRouter } from './routes/plan.js';
import { createCommuteRouter } from './routes/commute.js';
import { createExposureRouter } from './routes/exposure.js';
import { createChatRouter } from './routes/chat.js';
import type { AirQualityService } from './services/airQualityService.js';
import type { PlanService } from './services/planService.js';
import type { ChatService } from './services/chatService.js';
import type { AirQualityProvider } from './adapters/openMeteo.js';
import type { Config } from './config.js';
import type { Logger } from './logger.js';
import type { MemoryCache } from './adapters/memoryCache.js';
import type { AirSnapshot } from '../shared/types.js';
import { JSON_BODY_LIMIT, MS_PER_SECOND } from '../shared/constants.js';
import { RateLimitError } from '../shared/errors.js';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const _require = createRequire(import.meta.url);
const pinoHttp = _require('pino-http') as (opts: { logger: Logger }) => express.RequestHandler;

export interface AppDeps {
  airService: AirQualityService;
  planService: PlanService;
  chatService: ChatService;
  airProvider: AirQualityProvider;
  config: Config;
  logger: Logger;
  airCache: MemoryCache<AirSnapshot>;
}

/** Creates and configures API rate limiters with unified JSON error responses. */
function buildLimiters(config: Config) {
  const onLimit = (_req: express.Request, _res: express.Response, next: express.NextFunction) => {
    next(new RateLimitError(60));
  };
  const apiLimiter = rateLimit({
    windowMs: 60 * MS_PER_SECOND,
    max: config.RATE_LIMIT_API_PER_MIN,
    standardHeaders: true,
    legacyHeaders: false,
    handler: onLimit,
  });
  const llmLimiter = rateLimit({
    windowMs: 60 * MS_PER_SECOND,
    max: config.RATE_LIMIT_LLM_PER_MIN,
    standardHeaders: true,
    legacyHeaders: false,
    handler: onLimit,
  });
  return { apiLimiter, llmLimiter };
}

/** Mounts static file serving for public/ and public/assets/. */
function mountStaticFiles(app: express.Express, publicDir: string): void {
  app.use('/assets', express.static(join(publicDir, 'assets'), { maxAge: '1y', immutable: true }));
  app.use(
    express.static(publicDir, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
      },
    }),
  );
}

/** Creates the Express app with all middleware, routes and error handling. */
export function createApp(deps: AppDeps): express.Express {
  const { airService, planService, chatService, airProvider, config, logger, airCache } = deps;
  const app = express();

  app.set('trust proxy', 1);
  applySecurityMiddleware(app);
  app.use(requestIdMiddleware);
  app.use(pinoHttp({ logger }));
  app.use(express.json({ limit: JSON_BODY_LIMIT }));

  const { apiLimiter, llmLimiter } = buildLimiters(config);
  app.use('/api', apiLimiter);
  app.use('/api/plan', llmLimiter);
  app.use('/api/chat', llmLimiter);

  mountStaticFiles(app, join(__dirname, '../../public'));

  const llmConfigured = !!config.GEMINI_API_KEY;
  app.use(createHealthRouter({ llmConfigured, cacheSize: () => airCache.size() }));
  app.use(createGeocodeRouter(airProvider, logger));
  app.use(createAirRouter(airService, logger));
  app.use(createPlanRouter(planService, logger));
  app.use(createCommuteRouter(logger));
  app.use(createExposureRouter(logger));
  app.use(createChatRouter(chatService, logger));
  app.use(createErrorHandler(logger));

  return app;
}
