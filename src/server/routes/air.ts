import { Router } from 'express';
import { z } from 'zod';
import { ValidationError } from '../../shared/errors.js';
import { AirQualityService } from '../services/airQualityService.js';
import type { Logger } from '../logger.js';

const airQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
});

/** Air quality route — returns enriched snapshot with severity summary. */
export function createAirRouter(airService: AirQualityService, logger: Logger): Router {
  const router = Router();

  router.get('/api/air', async (req, res, next) => {
    const result = airQuerySchema.safeParse(req.query);
    if (!result.success) {
      return void next(new ValidationError('lat and lon are required as numbers in valid range.'));
    }
    const { lat, lon } = result.data;
    try {
      const snapshot = await airService.getSnapshot(lat, lon);
      const response = AirQualityService.toAirResponse(snapshot);
      logger.debug({ lat: lat.toFixed(1), lon: lon.toFixed(1) }, 'Air quality fetched');
      res.json(response);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
