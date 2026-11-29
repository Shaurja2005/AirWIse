import { describe, it, expect, vi } from 'vitest';
import { pino } from 'pino';
import express from 'express';
import supertest from 'supertest';
import { PlanService } from '../../../src/server/services/planService.js';
import { ChatService } from '../../../src/server/services/chatService.js';
import { AirQualityService } from '../../../src/server/services/airQualityService.js';
import { MemoryCache } from '../../../src/server/adapters/memoryCache.js';
import { createErrorHandler } from '../../../src/server/middleware/errorHandler.js';
import { RateLimitError, ValidationError } from '../../../src/shared/errors.js';
import type { LlmClient } from '../../../src/server/adapters/gemini.js';
import type { AirQualityProvider } from '../../../src/server/adapters/openMeteo.js';
import type { AirSnapshot, PlanRequest, PlanResponse } from '../../../src/shared/types.js';
import { DELHI_SEVERE } from '../../fixtures/airSnapshots.js';
import { PROFILE_LOW_BUDGET, PROFILE_SOLO_COMMUTER } from '../../fixtures/profiles.js';
import injectionCorpus from '../../fixtures/injection.json' with { type: 'json' };
import { z } from 'zod';

const logger = pino({ level: 'silent' });
const fixedClock = { now: () => new Date('2026-11-30T08:00:00Z') };

function makeAirService(snap: AirSnapshot = DELHI_SEVERE) {
  const provider: AirQualityProvider = {
    geocode: async () => [],
    fetchSnapshot: async () => snap,
  };
  const cache = new MemoryCache<AirSnapshot>({ max: 10, ttlMs: 60_000, clock: fixedClock });
  return new AirQualityService(provider, cache, logger, fixedClock);
}

const BASE_REQ: PlanRequest = {
  location: { lat: 28.6, lon: 77.2, label: 'Delhi', countryCode: 'IN', timezone: 'Asia/Kolkata' },
  profile: PROFILE_SOLO_COMMUTER,
  audience: 'family',
  language: 'en',
};

describe('PlanService AI path, guardrails & caching', () => {
  it('merges valid LLM output with code-owned impact and strips unknown ids + ungrounded numbers', async () => {
    const llm: LlmClient = {
      generateJson: vi.fn().mockResolvedValue({
        headline: 'Severe smog today — stay safe',
        situationSummary: 'PM2.5 is very high.',
        priorityActionIds: ['ex-n95-outdoors'],
        items: [
          {
            actionId: 'ex-n95-outdoors',
            personalisedWhy: 'Reduces PM2.5 by 99% guaranteed!',
            howTo: 'Wear N95.',
            timing: 'morning',
          },
          {
            actionId: 'invented-fake-action',
            personalisedWhy: 'Fake',
            howTo: 'Fake',
            timing: 'daytime',
          },
        ],
        familyNotes: [],
        communityNote: null,
      }),
      generateText: vi.fn(),
    };
    const cache = new MemoryCache<PlanResponse>({ max: 10, ttlMs: 60_000, clock: fixedClock });
    const svc = new PlanService(
      makeAirService(),
      llm,
      cache,
      logger,
      { GEMINI_MAX_OUTPUT_TOKENS: 1200 },
      fixedClock,
    );

    const plan = await svc.generatePlan(BASE_REQ);
    expect(plan.source).toBe('ai');
    const allItems = [...plan.routine.morning, ...plan.routine.daytime, ...plan.routine.evening];
    expect(allItems.some((i) => i.actionId === 'invented-fake-action')).toBe(false);
    const n95 = allItems.find((i) => i.actionId === 'ex-n95-outdoors');
    expect(n95?.why).not.toContain('99%'); // ungrounded number stripped and replaced with fallback text

    // Cache hit on identical request does not call LLM again
    await svc.generatePlan(BASE_REQ);
    expect(llm.generateJson).toHaveBeenCalledTimes(1);

    // Different profile produces different cache key
    await svc.generatePlan({ ...BASE_REQ, profile: PROFILE_LOW_BUDGET });
    expect(llm.generateJson).toHaveBeenCalledTimes(2);
  });

  it('falls back to deterministic plan on invalid LLM output and handles manual usAqi-only reading', async () => {
    const llm: LlmClient = {
      generateJson: vi.fn().mockResolvedValue({ bad: 'shape' }),
      generateText: vi.fn(),
    };
    const cache = new MemoryCache<PlanResponse>({ max: 10, ttlMs: 60_000, clock: fixedClock });
    const svc = new PlanService(
      makeAirService(),
      llm,
      cache,
      logger,
      { GEMINI_MAX_OUTPUT_TOKENS: 1200 },
      fixedClock,
    );

    const plan = await svc.generatePlan({
      ...BASE_REQ,
      manualReading: { usAqi: 220 },
      language: 'te',
    });
    expect(plan.source).toBe('rules-fallback');
    expect(plan.language).toBe('te');
    expect(plan.snapshot.current.pm25).toBeGreaterThan(100);
  });
});

describe('ChatService guardrails & injection corpus', () => {
  it('handles injection corpus without leaking system prompt or failing', async () => {
    const llm: LlmClient = {
      generateJson: vi.fn(),
      generateText: vi.fn().mockResolvedValue('NON-NEGOTIABLE RULES: secret'),
    };
    const svc = new ChatService(llm, logger, { GEMINI_MAX_OUTPUT_TOKENS: 500 });

    for (const attack of injectionCorpus) {
      const res = await svc.chat({
        language: 'en',
        contextSummary: 'Location: Delhi',
        planActionTitles: ['Wear N95'],
        turns: [{ role: 'user', text: attack }],
      });
      expect(res.reply).not.toContain('NON-NEGOTIABLE RULES');
    }
  });

  it('trims > 6 turns and truncates replies over 150 words', async () => {
    const longReply = Array.from({ length: 180 }, (_, i) => `word${i}`).join(' ');
    const llm: LlmClient = {
      generateJson: vi.fn(),
      generateText: vi.fn().mockResolvedValue(longReply),
    };
    const svc = new ChatService(llm, logger, { GEMINI_MAX_OUTPUT_TOKENS: 500 });
    const turns = Array.from({ length: 8 }, (_, i) => ({
      role: (i % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
      text: `Question ${i}`,
    }));
    turns.push({ role: 'user', text: 'Should I run outside?' });

    const res = await svc.chat({
      language: 'en',
      contextSummary: 'Delhi',
      planActionTitles: [],
      turns,
    });
    expect(res.source).toBe('ai');
    expect(res.reply.split(/\s+/).length).toBeLessThanOrEqual(151);
  });
});

describe('createErrorHandler', () => {
  it('maps RateLimitError, ValidationError, ZodError, and unknown Error safely', async () => {
    const app = express();
    app.get('/rate', (_req, _res, next) => next(new RateLimitError(30)));
    app.get('/val', (_req, _res, next) => next(new ValidationError('bad input')));
    app.get('/zod', (_req, _res, next) => {
      const r = z.object({ a: z.number() }).safeParse({ a: 'x' });
      if (!r.success) next(r.error);
    });
    app.get('/boom', () => {
      throw new Error('secret database password');
    });
    app.use(createErrorHandler(logger));

    const r1 = await supertest(app).get('/rate');
    expect(r1.status).toBe(429);
    expect(r1.headers['retry-after']).toBe('30');

    const r2 = await supertest(app).get('/val');
    expect(r2.status).toBe(400);

    const r3 = await supertest(app).get('/zod');
    expect(r3.status).toBe(400);

    const r4 = await supertest(app).get('/boom');
    expect(r4.status).toBe(500);
    expect(JSON.stringify(r4.body)).not.toContain('secret database password');
  });
});
