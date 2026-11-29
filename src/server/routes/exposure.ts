import { Router } from 'express';
import { exposureRequestSchema } from '../../shared/schemas.js';
import { ValidationError } from '../../shared/errors.js';
import { simulateExposure } from '../domain/exposure.js';
import type { Logger } from '../logger.js';
import type { SeverityLevel } from '../../shared/types.js';

/** Interactive exposure simulator route — runs pure domain math server-side. */
export function createExposureRouter(logger: Logger): Router {
  const router = Router();

  router.post('/api/impact/exposure', (req, res, next) => {
    const result = exposureRequestSchema.safeParse(req.body);
    if (!result.success) {
      const msg = result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
      return void next(new ValidationError(msg));
    }
    try {
      const data = result.data;
      const out = simulateExposure({
        profile: data.profile,
        pm25: data.pm25,
        severity: data.severity as SeverityLevel,
        exerciseWindowPm25: data.exerciseWindowPm25,
        effects: data.effects,
      });
      logger.debug({ effects: data.effects.length }, 'Exposure simulation computed');
      res.json(out);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
