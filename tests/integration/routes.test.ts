import { describe, it, expect, beforeAll } from 'vitest';
import supertest from 'supertest';
import { createTestApp } from '../helpers/testApp.js';
import type { Express } from 'express';

let app: Express;

beforeAll(() => {
  app = createTestApp();
});

const VALID_PLAN_BODY = {
  location: { lat: 28.6, lon: 77.2, label: 'Delhi', countryCode: 'IN', timezone: 'Asia/Kolkata' },
  profile: {
    children0to12: 1, teens13to17: 0, olderAdults: 0, pregnancy: false,
    respiratoryOrCardiac: false, commuteMode: 'car', commuteKmOneWay: 10,
    commuteDaysPerWeek: 5, outdoorExerciseMinutes: 30, cookingFuel: 'lpg',
    heating: 'none', homeType: 'apartment', hasPurifier: false, budget: 'medium',
  },
  audience: 'family',
  language: 'en',
};

describe('GET /api/health', () => {
  it('returns 200 with status ok', async () => {
    const res = await supertest(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('has llmConfigured equivalent in /api/ready', async () => {
    const res = await supertest(app).get('/api/ready');
    expect(res.status).toBe(200);
    expect(['configured', 'absent']).toContain(res.body.llm);
  });
});

describe('GET /api/geocode', () => {
  it('valid q → 200 with results array', async () => {
    const res = await supertest(app).get('/api/geocode?q=Delhi');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.results)).toBe(true);
  });

  it('missing q → 400', async () => {
    const res = await supertest(app).get('/api/geocode');
    expect(res.status).toBe(400);
  });

  it('q too short (1 char) → 400', async () => {
    const res = await supertest(app).get('/api/geocode?q=a');
    expect(res.status).toBe(400);
  });
});

describe('GET /api/air', () => {
  it('valid lat/lon → 200 with summary', async () => {
    const res = await supertest(app).get('/api/air?lat=28.6&lon=77.2');
    expect(res.status).toBe(200);
    expect(typeof res.body.summary?.level).toBe('number');
  });

  it('missing params → 400', async () => {
    const res = await supertest(app).get('/api/air');
    expect(res.status).toBe(400);
  });

  it('invalid lat → 400', async () => {
    const res = await supertest(app).get('/api/air?lat=999&lon=77');
    expect(res.status).toBe(400);
  });
});

describe('POST /api/plan', () => {
  it('valid body → 200 with headline and routine', async () => {
    const res = await supertest(app).post('/api/plan').send(VALID_PLAN_BODY);
    expect(res.status).toBe(200);
    expect(typeof res.body.headline).toBe('string');
    expect(typeof res.body.routine?.morning).toBe('object');
    expect(['ai', 'rules-fallback']).toContain(res.body.source);
  });

  it('missing location → 400', async () => {
    const res = await supertest(app).post('/api/plan').send({ ...VALID_PLAN_BODY, location: undefined });
    expect(res.status).toBe(400);
  });

  it('invalid audience → 400', async () => {
    const res = await supertest(app).post('/api/plan').send({ ...VALID_PLAN_BODY, audience: 'invalid' });
    expect(res.status).toBe(400);
  });
});

describe('POST /api/chat', () => {
  it('valid body → 200 with reply', async () => {
    const res = await supertest(app).post('/api/chat').send({
      location: { lat: 28.6, lon: 77.2, label: 'Delhi', countryCode: 'IN', timezone: 'Asia/Kolkata' },
      profile: VALID_PLAN_BODY.profile,
      language: 'en',
      planActionTitles: ['Stay indoors'],
      turns: [{ role: 'user', text: 'Is it safe outside?' }],
    });
    expect(res.status).toBe(200);
    expect(typeof res.body.reply).toBe('string');
  });
});

describe('POST /api/impact/commute', () => {
  it('valid body → 200', async () => {
    const res = await supertest(app).post('/api/impact/commute').send({
      distanceKmOneWay: 10, daysPerWeek: 5, from: 'car', to: 'metro',
    });
    expect(res.status).toBe(200);
  });
});

describe('Security headers', () => {
  it('X-Content-Type-Options: nosniff present', async () => {
    const res = await supertest(app).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('X-Request-Id present', async () => {
    const res = await supertest(app).get('/api/health');
    expect(typeof res.headers['x-request-id']).toBe('string');
  });
});
