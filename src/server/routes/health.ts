import { Router } from 'express';

/**
 * Health and readiness routes. No external dependencies checked in /api/health
 * to avoid exposing internal dependency state; just confirms the server is alive.
 */
export function createHealthRouter(deps: {
  llmConfigured: boolean;
  cacheSize: () => number;
}): Router {
  const router = Router();

  router.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', version: '1.0.0', uptimeS: Math.floor(process.uptime()) });
  });

  router.get('/api/ready', (_req, res) => {
    res.json({
      llm: deps.llmConfigured ? 'configured' : 'absent',
      cache: { size: deps.cacheSize() },
    });
  });

  return router;
}
