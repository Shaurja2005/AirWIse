import { Router } from 'express';
import { planRequestSchema } from '../../shared/schemas.js';
import { ValidationError } from '../../shared/errors.js';
import { PlanService } from '../services/planService.js';
import type { Logger } from '../logger.js';
import type { PlanRequest } from '../../shared/types.js';

/** Plan generation route — validates request strictly, returns AI or fallback plan. */
export function createPlanRouter(planService: PlanService, logger: Logger): Router {
  const router = Router();

  router.post('/api/plan', async (req, res, next) => {
    const result = planRequestSchema.safeParse(req.body);
    if (!result.success) {
      const msg = result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
      return void next(new ValidationError(msg));
    }
    try {
      const plan = await planService.generatePlan(result.data as PlanRequest);
      logger.info({ source: plan.source, language: plan.language }, 'Plan request served');
      res.json(plan);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
