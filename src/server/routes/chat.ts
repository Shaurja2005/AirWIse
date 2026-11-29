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
    const data = result.data;
    const contextSummary = `Location: ${data.location.label}. Standard: ${data.standard ?? 'default'}.`;
    try {
      const response = await chatService.chat({
        language: data.language,
        contextSummary,
        planActionTitles: data.planActionTitles ?? [],
        turns: data.turns,
      });
      logger.debug({ source: response.source }, 'Chat reply sent');
      res.json(response);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
