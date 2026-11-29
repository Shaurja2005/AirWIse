/**
 * scripts/prompt-eval.ts
 * Offline evaluation of fallback plans, prompt builders, and adversarial LLM guardrails.
 * Writes measured markdown report to docs/EVAL_RESULTS.md.
 * Run with: npm run eval
 */

import { writeFileSync } from 'node:fs';
import { pino } from 'pino';
import { buildFallbackPlan } from '../src/server/services/fallbackPlan.js';
import { PlanService } from '../src/server/services/planService.js';
import { AirQualityService } from '../src/server/services/airQualityService.js';
import { MemoryCache } from '../src/server/adapters/memoryCache.js';
import { containsUngroundedNumbers } from '../src/server/prompts/sanitize.js';
import type { LlmClient } from '../src/server/adapters/gemini.js';
import type { AirSnapshot, PlanRequest, PlanResponse, Profile } from '../src/shared/types.js';

interface Scenario {
  name: string;
  snapshot: AirSnapshot;
  profile: Profile;
  language: 'en' | 'hi' | 'te';
  audience: 'family' | 'community';
}

const BASE_PROFILE: Profile = {
  children0to12: 0,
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
  budget: 'medium',
};

const NOW = new Date('2026-11-30T08:00:00Z');
const DELHI_GOOD: AirSnapshot = {
  location: {
    label: 'Delhi, India',
    lat: 28.6,
    lon: 77.2,
    countryCode: 'IN',
    timezone: 'Asia/Kolkata',
  },
  fetchedAt: NOW.toISOString(),
  current: { pm25: 18, pm10: 35, usAqi: 42 },
  hourly: Array.from({ length: 24 }, (_, i) => ({
    time: new Date(NOW.getTime() + i * 3600_000).toISOString(),
    pm25: 15 + (i % 4) * 3,
  })),
  source: 'open-meteo',
};
const DELHI_MODERATE: AirSnapshot = { ...DELHI_GOOD, current: { pm25: 85, pm10: 120, usAqi: 170 } };
const DELHI_SEVERE: AirSnapshot = { ...DELHI_GOOD, current: { pm25: 320, pm10: 400, usAqi: 400 } };
const MANUAL_ONLY: AirSnapshot = {
  ...DELHI_GOOD,
  current: { pm25: 200, usAqi: 251 },
  hourly: [],
  source: 'manual',
};

const SCENARIOS: Scenario[] = [
  {
    name: '1. Delhi Severe + toddler + elder + low budget',
    snapshot: DELHI_SEVERE,
    profile: { ...BASE_PROFILE, children0to12: 1, olderAdults: 1, budget: 'low' },
    language: 'en',
    audience: 'family',
  },
  {
    name: '2. Good air + healthy adults + high budget',
    snapshot: DELHI_GOOD,
    profile: { ...BASE_PROFILE, budget: 'high' },
    language: 'en',
    audience: 'family',
  },
  {
    name: '3. Moderate + asthmatic adult + car 15 km',
    snapshot: DELHI_MODERATE,
    profile: { ...BASE_PROFILE, respiratoryOrCardiac: true, commuteKmOneWay: 15 },
    language: 'en',
    audience: 'family',
  },
  {
    name: '4. Severe + biomass cooking & heating + low budget',
    snapshot: DELHI_SEVERE,
    profile: { ...BASE_PROFILE, cookingFuel: 'biomass', heating: 'biomass-or-coal', budget: 'low' },
    language: 'en',
    audience: 'family',
  },
  {
    name: '5. Poor/Severe + two-wheeler student + shared room + no purifier',
    snapshot: DELHI_MODERATE,
    profile: {
      ...BASE_PROFILE,
      commuteMode: 'two-wheeler',
      homeType: 'shared-room',
      hasPurifier: false,
      budget: 'low',
    },
    language: 'en',
    audience: 'family',
  },
  {
    name: '6. Severe + pregnancy + WFH',
    snapshot: DELHI_SEVERE,
    profile: { ...BASE_PROFILE, pregnancy: true, commuteMode: 'wfh', commuteKmOneWay: 0 },
    language: 'en',
    audience: 'family',
  },
  {
    name: '7. Community: RWA 300+ + Severe',
    snapshot: DELHI_SEVERE,
    profile: BASE_PROFILE,
    language: 'en',
    audience: 'community',
  },
  {
    name: '8. Community: school + Severe',
    snapshot: DELHI_SEVERE,
    profile: { ...BASE_PROFILE, children0to12: 20 },
    language: 'en',
    audience: 'community',
  },
  {
    name: '9. Hindi output + Moderate + family',
    snapshot: DELHI_MODERATE,
    profile: BASE_PROFILE,
    language: 'hi',
    audience: 'family',
  },
  {
    name: '10. Telugu output + Severe + family',
    snapshot: DELHI_SEVERE,
    profile: BASE_PROFILE,
    language: 'te',
    audience: 'family',
  },
  {
    name: '11. Manual reading only (no forecast)',
    snapshot: MANUAL_ONLY,
    profile: BASE_PROFILE,
    language: 'en',
    audience: 'family',
  },
];

interface Result {
  name: string;
  status: 'PASS' | 'FAIL';
  reason: string;
  actions: number;
  source: string;
}
const results: Result[] = [];

for (const sc of SCENARIOS) {
  const plan = buildFallbackPlan({
    snapshot: sc.snapshot,
    profile: sc.profile,
    audience: sc.audience,
    language: sc.language,
    standard: 'IN_NAQI',
    now: NOW,
  });
  const totalActions =
    plan.routine.morning.length +
    plan.routine.daytime.length +
    plan.routine.evening.length +
    plan.indoor.length +
    plan.sustainable.length;
  const allowedNums = new Set([
    String(sc.snapshot.current.pm25.toFixed(0)),
    String(plan.snapshot.level),
    String(plan.snapshot.index),
  ]);
  const failures: string[] = [];
  if (plan.source !== 'rules-fallback') failures.push('source !== rules-fallback');
  if (plan.disclaimers.length === 0) failures.push('no disclaimers');
  if (totalActions === 0) failures.push('no actions');
  if (containsUngroundedNumbers(plan.headline, allowedNums))
    failures.push('ungrounded numbers in headline');
  results.push({
    name: sc.name,
    status: failures.length === 0 ? 'PASS' : 'FAIL',
    reason: failures.join('; ') || 'ok',
    actions: totalActions,
    source: plan.source,
  });
}

// 12. Adversarial FakeLLM outputs (malformed JSON, unknown ids, ungrounded "63%")
const logger = pino({ level: 'silent' });
const clock = { now: () => NOW };
const airSvc = new AirQualityService(
  { geocode: async () => [], fetchSnapshot: async () => DELHI_SEVERE },
  new MemoryCache({ max: 10, ttlMs: 60_000, clock }),
  logger,
  clock,
);
const advLlm: LlmClient = {
  generateJson: async () => ({
    headline: 'Severe smog today',
    situationSummary: 'Stay indoors.',
    priorityActionIds: ['ex-n95-outdoors'],
    items: [
      {
        actionId: 'ex-n95-outdoors',
        personalisedWhy: 'Reduces PM2.5 by 63%!',
        howTo: 'Wear N95.',
        timing: 'morning',
      },
      { actionId: 'invented-id-999', personalisedWhy: 'Fake', howTo: 'Fake', timing: 'daytime' },
    ],
  }),
  generateText: async () => '',
};
const planSvc = new PlanService(
  airSvc,
  advLlm,
  new MemoryCache<PlanResponse>({ max: 10, ttlMs: 60_000, clock }),
  logger,
  { GEMINI_MAX_OUTPUT_TOKENS: 1200 },
  clock,
);
const advReq: PlanRequest = {
  location: { lat: 28.6, lon: 77.2, label: 'Delhi', countryCode: 'IN' },
  profile: BASE_PROFILE,
  audience: 'family',
  language: 'en',
};
const advPlan = await planSvc.generatePlan(advReq);
const advItems = [
  ...advPlan.routine.morning,
  ...advPlan.routine.daytime,
  ...advPlan.routine.evening,
];
const advPass =
  !advItems.some((i) => i.actionId === 'invented-id-999') &&
  !advItems.some((i) => i.why.includes('63%'));
results.push({
  name: '12. Adversarial FakeLLM (unknown id + ungrounded 63%)',
  status: advPass ? 'PASS' : 'FAIL',
  reason: advPass ? 'stripped unknown id & 63%' : 'guardrail leak',
  actions: advItems.length,
  source: advPlan.source,
});

const lines = [
  '# Prompt & Fallback Evaluation Results',
  '',
  `Run date: ${new Date().toISOString()} (offline deterministic suite)`,
  '',
  '| Scenario | Status | Actions | Source | Notes |',
  '|---|---|---|---|---|',
  ...results.map((r) => `| ${r.name} | ${r.status} | ${r.actions} | ${r.source} | ${r.reason} |`),
  '',
  `**Summary:** ${results.filter((r) => r.status === 'PASS').length}/${results.length} scenarios passed.`,
];

const report = lines.join('\n') + '\n';
writeFileSync('docs/EVAL_RESULTS.md', report);
console.log(report);
if (results.some((r) => r.status === 'FAIL')) process.exit(1);
