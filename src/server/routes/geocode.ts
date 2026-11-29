import { Router } from 'express';
import { geocodeQuerySchema } from '../../shared/schemas.js';
import { ValidationError } from '../../shared/errors.js';
import type { AirQualityProvider } from '../adapters/openMeteo.js';
import type { Logger } from '../logger.js';

/** Geocoding route — proxies to Open-Meteo search with strict input validation. */
export function createGeocodeRouter(provider: AirQualityProvider, logger: Logger): Router {
  const router = Router();

  router.get('/api/geocode', async (req, res, next) => {
    const result = geocodeQuerySchema.safeParse(req.query);
    if (!result.success) {
      return void next(new ValidationError('Query param "q" must be 2–80 characters.'));
    }
    const { q } = result.data;
    try {
      const signal = AbortSignal.timeout(5_000);
      const locations = await provider.geocode(q, signal);
      logger.debug({ count: locations.length }, 'Geocode results');
      res.json({ results: locations });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
