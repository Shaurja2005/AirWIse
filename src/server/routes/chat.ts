import { Router } from 'express';
import { chatRequestSchema } from '../../shared/schemas.js';
import { ValidationError } from '../../shared/errors.js';
import { ChatService } from '../services/chatService.js';
import type { Logger } from '../logger.js';

/** Chat follow-up route — Q&A grounded in the current plan snapshot. */
export function createChatRouter(chatService: ChatService, logger: Logger): Router {
  const router = Router();

  router.post('/api/chat', async (req, res, next) => {
    const result = chatRequestSchema.safeParse(req.body);
    if (!result.success) {
      const msg = result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
      return void next(new ValidationError(msg));
    }
    const { location, profile, standard, language, planActionTitles, turns } = result.data;
    const contextSummary = [
      `Location: ${location.label}`,
      `Standard: ${standard ?? 'auto'}`,
      `Household: children=${profile.children0to12}, elders65+=${profile.olderAdults}, pregnancy=${profile.pregnancy}, respiratory_cardiac=${profile.respiratoryOrCardiac}`,
      `Lifestyle: commute=${profile.commuteMode}(${profile.commuteKmOneWay}km), cooking=${profile.cookingFuel}, heating=${profile.heating}, purifier=${profile.hasPurifier}, budget=${profile.budget}`,
    ].join('. ');
    try {
      const response = await chatService.chat({
        language,
        contextSummary,
        planActionTitles: planActionTitles ?? [],
        turns,
      });
      logger.debug({ source: response.source }, 'Chat reply sent');
      res.json(response);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
