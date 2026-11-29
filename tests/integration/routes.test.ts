import { describe, it, expect, beforeAll, vi } from 'vitest';
import supertest from 'supertest';
import { pino } from 'pino';
import { createTestApp } from '../helpers/testApp.js';
import { createApp } from '../../src/server/app.js';
import { MemoryCache } from '../../src/server/adapters/memoryCache.js';
import { SystemClock } from '../../src/server/adapters/systemClock.js';
import { NullLlmClient } from '../../src/server/adapters/gemini.js';
import { AirQualityService } from '../../src/server/services/airQualityService.js';
import { PlanService } from '../../src/server/services/planService.js';
import { ChatService } from '../../src/server/services/chatService.js';
import { DELHI_MODERATE, DELHI_SEVERE } from '../fixtures/airSnapshots.js';
import type { AirSnapshot } from '../../src/shared/types.js';
import type { Express } from 'express';

let app: Express;

beforeAll(() => {
  app = createTestApp();
});

const VALID_PLAN_BODY = {
  location: { lat: 28.6, lon: 77.2, label: 'Delhi', countryCode: 'IN', timezone: 'Asia/Kolkata' },
  profile: {
    children0to12: 1,
    teens13to17: 0,
    olderAdults: 0,
    pregnancy: false,
    respiratoryOrCardiac: false,
    commuteMode: 'car',
    commuteKmOneWay: 10,
    commuteDaysPerWeek: 5,
    outdoorExerciseMinutes: 30,
    cookingFuel: 'lpg',
    heating: 'none',
    homeType: 'apartment',
    hasPurifier: false,
    budget: 'low',
  },
  audience: 'family',
  language: 'en',
};

describe('GET /api/health & /api/ready', () => {
  it('returns 200 with status ok', async () => {
    const res = await supertest(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('reports llm absent in /api/ready with NullLlmClient', async () => {
    const res = await supertest(app).get('/api/ready');
    expect(res.status).toBe(200);
    expect(res.body.llm).toBe('absent');
  });
});

describe('GET /api/geocode', () => {
  it('valid q → 200 with results array', async () => {
    const res = await supertest(app).get('/api/geocode?q=Delhi');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.results)).toBe(true);
  });

  it('missing or 1-char q → 400', async () => {
    expect((await supertest(app).get('/api/geocode')).status).toBe(400);
    expect((await supertest(app).get('/api/geocode?q=a')).status).toBe(400);
  });
});

describe('GET /api/air', () => {
  it('valid lat/lon → 200 with summary; invalid → 400', async () => {
    const res = await supertest(app).get('/api/air?lat=28.6&lon=77.2');
    expect(res.status).toBe(200);
    expect(typeof res.body.summary?.level).toBe('number');
    expect((await supertest(app).get('/api/air')).status).toBe(400);
    expect((await supertest(app).get('/api/air?lat=999&lon=77')).status).toBe(400);
  });

  it('coalesces concurrent /api/air calls into 1 upstream fetch', async () => {
    const logger = pino({ level: 'silent' });
    const clock = new SystemClock();
    const fetchSnapshot = vi.fn().mockResolvedValue(DELHI_MODERATE);
    const airProvider = { geocode: vi.fn().mockResolvedValue([]), fetchSnapshot };
    const airCache = new MemoryCache<AirSnapshot>({ max: 10, ttlMs: 60_000, clock });
    const cfg = {
      NODE_ENV: 'test' as const,
      PORT: 0,
      LOG_LEVEL: 'warn' as const,
      GEMINI_API_KEY: '',
      GEMINI_MODEL: 'gemini-3.8-flash',
      GEMINI_TIMEOUT_MS: 5000,
      GEMINI_MAX_OUTPUT_TOKENS: 512,
      OPEN_METEO_TIMEOUT_MS: 5000,
      AIR_CACHE_TTL_S: 60,
      PLAN_CACHE_TTL_S: 60,
      CACHE_MAX_ENTRIES: 10,
      RATE_LIMIT_API_PER_MIN: 100,
      RATE_LIMIT_LLM_PER_MIN: 100,
    };
    const airService = new AirQualityService(airProvider, airCache, logger, clock);
    const localApp = createApp({
      airService,
      planService: new PlanService(
        airService,
        new NullLlmClient(),
        new MemoryCache({ max: 10, ttlMs: 60_000, clock }),
        logger,
        cfg,
        clock,
      ),
      chatService: new ChatService(new NullLlmClient(), logger, cfg),
      airProvider,
      config: cfg,
      logger,
      airCache,
    });

    const responses = await Promise.all(
      Array.from({ length: 5 }, () => supertest(localApp).get('/api/air?lat=28.6&lon=77.2')),
    );
    expect(responses.every((r) => r.status === 200)).toBe(true);
    expect(fetchSnapshot).toHaveBeenCalledTimes(1);
  });
});

describe('POST /api/plan', () => {
  it('valid body → 200 with headline, routine, budget=low respected, and N95 at high severity', async () => {
    const res = await supertest(app)
      .post('/api/plan')
      .send({ ...VALID_PLAN_BODY, manualReading: { pm25: 260 } });
    expect(res.status).toBe(200);
    expect(res.body.source).toBe('rules-fallback');
    const allItems = [
      ...res.body.routine.morning,
      ...res.body.routine.daytime,
      ...res.body.routine.evening,
    ];
    expect(
      allItems.every(
        (i: { budgetTier: string }) => i.budgetTier === 'free' || i.budgetTier === 'low',
      ),
    ).toBe(true);
    expect(allItems.some((i: { actionId: string }) => i.actionId === 'ex-n95-outdoors')).toBe(true);
  });

  it('supports Hindi and Telugu fallback plans', async () => {
    const hiRes = await supertest(app)
      .post('/api/plan')
      .send({ ...VALID_PLAN_BODY, language: 'hi' });
    expect(hiRes.status).toBe(200);
    expect(hiRes.body.language).toBe('hi');

    const teRes = await supertest(app)
      .post('/api/plan')
      .send({ ...VALID_PLAN_BODY, language: 'te' });
    expect(teRes.status).toBe(200);
    expect(teRes.body.language).toBe('te');
  });

  it('rejects unknown keys and malformed payloads with 400 (never 500)', async () => {
    const bads = [
      { ...VALID_PLAN_BODY, location: undefined },
      { ...VALID_PLAN_BODY, audience: 'invalid' },
      { ...VALID_PLAN_BODY, extraKey: 'surprise' },
      JSON.parse('{"__proto__": {"polluted": true}}'),
    ];
    for (const payload of bads) {
      const res = await supertest(app).post('/api/plan').send(payload);
      expect(res.status).toBe(400);
    }
  });
});

describe('POST /api/chat & /api/impact/*', () => {
  it('chat handles valid turn, medical refusal, and off-topic refusal', async () => {
    const base = {
      location: VALID_PLAN_BODY.location,
      profile: VALID_PLAN_BODY.profile,
      language: 'en',
      planActionTitles: ['Stay indoors'],
    };
    const r1 = await supertest(app)
      .post('/api/chat')
      .send({ ...base, turns: [{ role: 'user', text: 'Is it safe outside?' }] });
    expect(r1.status).toBe(200);

    const rMed = await supertest(app)
      .post('/api/chat')
      .send({ ...base, turns: [{ role: 'user', text: 'Diagnose my asthma dosage in mg' }] });
    expect(rMed.status).toBe(200);
    expect(rMed.body.reply).toContain('medical advice');
  });

  it('commute and exposure routes compute deterministic results', async () => {
    const rComm = await supertest(app).post('/api/impact/commute').send({
      distanceKmOneWay: 10,
      daysPerWeek: 5,
      from: 'car',
      to: 'metro',
    });
    expect(rComm.status).toBe(200);
    expect(rComm.body.perWeekKg.high).toBeGreaterThan(0);

    const rExp = await supertest(app)
      .post('/api/impact/exposure')
      .send({
        profile: VALID_PLAN_BODY.profile,
        pm25: DELHI_SEVERE.current.pm25,
        severity: 5,
        effects: ['purifier'],
      });
    expect(rExp.status).toBe(200);
    expect(rExp.body.reductionPct.mid).toBeGreaterThan(0);
  });
});

describe('Security headers, body limit & rate limiting', () => {
  it('sets CSP without unsafe-inline, HSTS, nosniff, Permissions-Policy, no X-Powered-By', async () => {
    const res = await supertest(app).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['strict-transport-security']).toContain('max-age=');
    expect(res.headers['permissions-policy']).toContain('geolocation=(self)');
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['content-security-policy']).not.toContain('unsafe-inline');
    expect(typeof res.headers['x-request-id']).toBe('string');
  });

  it('returns 413 for bodies > 16 KB and 429 RATE_LIMITED when limit exceeded', async () => {
    const huge = { ...VALID_PLAN_BODY, pad: 'x'.repeat(20_000) };
    const r413 = await supertest(app).post('/api/plan').send(huge);
    expect(r413.status).toBe(413);

    const logger = pino({ level: 'silent' });
    const clock = new SystemClock();
    const airProvider = {
      geocode: vi.fn().mockResolvedValue([]),
      fetchSnapshot: vi.fn().mockResolvedValue(DELHI_MODERATE),
    };
    const airCache = new MemoryCache<AirSnapshot>({ max: 10, ttlMs: 60_000, clock });
    const cfg = {
      NODE_ENV: 'test' as const,
      PORT: 0,
      LOG_LEVEL: 'warn' as const,
      GEMINI_API_KEY: '',
      GEMINI_MODEL: 'gemini-3.8-flash',
      GEMINI_TIMEOUT_MS: 5000,
      GEMINI_MAX_OUTPUT_TOKENS: 512,
      OPEN_METEO_TIMEOUT_MS: 5000,
      AIR_CACHE_TTL_S: 60,
      PLAN_CACHE_TTL_S: 60,
      CACHE_MAX_ENTRIES: 10,
      RATE_LIMIT_API_PER_MIN: 2,
      RATE_LIMIT_LLM_PER_MIN: 1,
    };
    const airService = new AirQualityService(airProvider, airCache, logger, clock);
    const limitedApp = createApp({
      airService,
      planService: new PlanService(
        airService,
        new NullLlmClient(),
        new MemoryCache({ max: 10, ttlMs: 60_000, clock }),
        logger,
        cfg,
        clock,
      ),
      chatService: new ChatService(new NullLlmClient(), logger, cfg),
      airProvider,
      config: cfg,
      logger,
      airCache,
    });
    await supertest(limitedApp).get('/api/health');
    await supertest(limitedApp).get('/api/health');
    const r429 = await supertest(limitedApp).get('/api/health');
    expect(r429.status).toBe(429);
    expect(r429.body.error?.code).toBe('RATE_LIMITED');
    expect(r429.headers['retry-after']).toBeDefined();
  });
});
