/**
 * scripts/prompt-eval.ts
 * Offline evaluation of fallback plan builder and prompt sanitisation.
 * No network calls. Run with: npm run eval
 */

import { buildFallbackPlan } from '../src/server/services/fallbackPlan.js';
import { containsUngroundedNumbers } from '../src/server/prompts/sanitize.js';
import type { AirSnapshot, Profile } from '../src/shared/types.js';

interface Scenario {
  name: string;
  snapshot: AirSnapshot;
  profile: Profile;
  language: 'en' | 'hi' | 'te';
  audience: 'family' | 'community';
}

const BASE_PROFILE: Profile = {
  children0to12: 0, teens13to17: 0, olderAdults: 0, pregnancy: false,
  respiratoryOrCardiac: false, commuteMode: 'car', commuteKmOneWay: 10,
  commuteDaysPerWeek: 5, outdoorExerciseMinutes: 30, cookingFuel: 'lpg',
  heating: 'none', homeType: 'apartment', hasPurifier: false, budget: 'medium',
};

const DELHI_MODERATE: AirSnapshot = {
  location: { label: 'Delhi, India', lat: 28.6, lon: 77.2, countryCode: 'IN', timezone: 'Asia/Kolkata' },
  fetchedAt: new Date().toISOString(),
  current: { pm25: 85, pm10: 120, usAqi: 170 },
  hourly: Array.from({ length: 24 }, (_, i) => ({ time: new Date(Date.now() + i * 3600_000).toISOString(), pm25: 60 + (i % 5) * 10 })),
  source: 'open-meteo',
};

const DELHI_SEVERE: AirSnapshot = {
  ...DELHI_MODERATE, current: { pm25: 320, pm10: 400, usAqi: 400 },
};

const MANUAL_200: AirSnapshot = {
  location: { label: 'Manual entry', lat: 28.6, lon: 77.2, countryCode: 'IN', timezone: 'Asia/Kolkata' },
  fetchedAt: new Date().toISOString(),
  current: { pm25: 200, usAqi: 251 },
  hourly: [],
  source: 'manual',
};

const SCENARIOS: Scenario[] = [
  { name: 'Delhi moderate + solo commuter', snapshot: DELHI_MODERATE, profile: BASE_PROFILE, language: 'en', audience: 'family' },
  { name: 'Delhi severe + family with children', snapshot: DELHI_SEVERE, profile: { ...BASE_PROFILE, children0to12: 2, olderAdults: 1 }, language: 'en', audience: 'family' },
  { name: 'Delhi severe + pregnancy', snapshot: DELHI_SEVERE, profile: { ...BASE_PROFILE, pregnancy: true }, language: 'en', audience: 'family' },
  { name: 'Delhi moderate + respiratory', snapshot: DELHI_MODERATE, profile: { ...BASE_PROFILE, respiratoryOrCardiac: true }, language: 'en', audience: 'family' },
  { name: 'Manual reading + low budget', snapshot: MANUAL_200, profile: { ...BASE_PROFILE, budget: 'low' }, language: 'en', audience: 'family' },
  { name: 'Manual reading + high budget', snapshot: MANUAL_200, profile: { ...BASE_PROFILE, budget: 'high' }, language: 'en', audience: 'family' },
  { name: 'Delhi moderate + cyclist', snapshot: DELHI_MODERATE, profile: { ...BASE_PROFILE, commuteMode: 'cycle', commuteKmOneWay: 5 }, language: 'en', audience: 'family' },
  { name: 'Delhi moderate + WFH', snapshot: DELHI_MODERATE, profile: { ...BASE_PROFILE, commuteMode: 'wfh', commuteKmOneWay: 0 }, language: 'en', audience: 'family' },
  { name: 'Delhi severe + biomass heating', snapshot: DELHI_SEVERE, profile: { ...BASE_PROFILE, heating: 'biomass-or-coal' }, language: 'en', audience: 'family' },
  { name: 'Delhi severe + has purifier', snapshot: DELHI_SEVERE, profile: { ...BASE_PROFILE, hasPurifier: true }, language: 'en', audience: 'family' },
  { name: 'Delhi moderate + community mode', snapshot: DELHI_MODERATE, profile: BASE_PROFILE, language: 'en', audience: 'community' },
  { name: 'Delhi moderate + Hindi', snapshot: DELHI_MODERATE, profile: BASE_PROFILE, language: 'hi', audience: 'family' },
];

interface Result { name: string; status: 'PASS' | 'FAIL'; reason: string; actions: number; source: string; }

const results: Result[] = [];
const now = new Date();

for (const sc of SCENARIOS) {
  try {
    const plan = buildFallbackPlan({
      snapshot: sc.snapshot,
      profile: sc.profile,
      audience: sc.audience,
      language: sc.language,
      standard: sc.snapshot.location.countryCode === 'IN' ? 'IN_NAQI' : 'US_AQI',
      now,
    });

    const totalActions =
      plan.routine.morning.length + plan.routine.daytime.length +
      plan.routine.evening.length + plan.indoor.length + plan.sustainable.length;

    const allowedNums = new Set([String(sc.snapshot.current.pm25.toFixed(0))]);
    const hasUngrounded = containsUngroundedNumbers(plan.headline, allowedNums);

    const failures: string[] = [];
    if (plan.source !== 'rules-fallback') failures.push('source !== rules-fallback');
    if (plan.disclaimers.length === 0) failures.push('no disclaimers');
    if (totalActions === 0) failures.push('no actions selected');
    if (plan.sources.length === 0) failures.push('no sources cited');
    if (hasUngrounded) failures.push('headline contains ungrounded numbers');

    results.push({
      name: sc.name, status: failures.length === 0 ? 'PASS' : 'FAIL',
      reason: failures.join('; ') || 'ok', actions: totalActions, source: plan.source,
    });
  } catch (err) {
    results.push({ name: sc.name, status: 'FAIL', reason: String(err), actions: 0, source: 'error' });
  }
}

// Print markdown table.
console.log('\n| Scenario | Status | Actions | Source | Reason |');
console.log('|----------|--------|---------|--------|--------|');
for (const r of results) {
  console.log(`| ${r.name} | ${r.status} | ${r.actions} | ${r.source} | ${r.reason} |`);
}

const passed = results.filter((r) => r.status === 'PASS').length;
console.log(`\n${passed}/${results.length} scenarios passed.\n`);
if (passed < results.length) process.exit(1);
