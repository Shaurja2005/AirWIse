import { Router } from 'express';
import { commuteSwapSchema } from '../../shared/schemas.js';
import { computeCommuteSwap } from '../domain/emissions.js';
import { ValidationError } from '../../shared/errors.js';
import type { Logger } from '../logger.js';
import type { EmissionMode } from '../domain/emissions.js';

/** Commute swap emissions calculator route. */
export function createCommuteRouter(logger: Logger): Router {
  const router = Router();

  router.post('/api/impact/commute', (req, res, next) => {
    const result = commuteSwapSchema.safeParse(req.body);
    if (!result.success) {
      const msg = result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
      return void next(new ValidationError(msg));
    }
    try {
      const data = result.data;
      const swap = computeCommuteSwap({
        distanceKmOneWay: data.distanceKmOneWay,
        daysPerWeek: data.daysPerWeek,
        from: data.from as EmissionMode,
        to: data.to as EmissionMode,
        occupancyFrom: data.occupancyFrom,
        occupancyTo: data.occupancyTo,
        weeks: data.weeks,
      });
      logger.debug({ from: data.from, to: data.to }, 'Commute swap computed');
      res.json(swap);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
