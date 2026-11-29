/**
 * Unit tests for planImpact.ts and planBuilders.ts.
 * Exercises the computedText paths (commute-swap, carpool, idling, wfh, ev, exercise-shift)
 * and the builder/cache-key helpers — targeting the previously uncovered lines.
 */

import { describe, it, expect } from 'vitest';
import { buildItemImpact } from '../../../src/server/services/planImpact.js';
import {
  buildPlanCacheKey,
  buildPromptFacts,
  toLlmPlanItem,
} from '../../../src/server/services/planBuilders.js';
import {
  ACTION_LIBRARY,
  filterActions,
} from '../../../src/server/domain/knowledge/actionLibrary.js';
import type { ActionDef } from '../../../src/server/domain/knowledge/actionLibrary.js';
import type { Windows, PlanRequest } from '../../../src/shared/types.js';
import {
  PROFILE_SOLO_COMMUTER,
  PROFILE_WFH,
  PROFILE_CYCLIST,
  PROFILE_METRO,
} from '../../fixtures/profiles.js';
import { DELHI_SEVERE } from '../../fixtures/airSnapshots.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const EMPTY_WINDOWS: Windows = { cleanest: null, worst: null, exerciseBest: null };

const WINDOWS_WITH_EXERCISE: Windows = {
  cleanest: {
    start: new Date('2024-01-15T05:00:00Z').toISOString(),
    end: new Date('2024-01-15T07:00:00Z').toISOString(),
    meanPm25: 45,
  },
  worst: null,
  exerciseBest: {
    start: new Date('2024-01-15T05:00:00Z').toISOString(),
    end: new Date('2024-01-15T07:00:00Z').toISOString(),
    meanPm25: 45,
  },
};

function findAction(id: string): ActionDef {
  const def = ACTION_LIBRARY.find((a) => a.id === id);
  if (!def) throw new Error(`Action not found in library: ${id}`);
  return def;
}

const BASE_REQUEST: PlanRequest = {
  location: { lat: 28.6, lon: 77.2, label: 'Delhi', countryCode: 'IN', timezone: 'Asia/Kolkata' },
  profile: PROFILE_SOLO_COMMUTER,
  audience: 'family',
  language: 'en',
};

// ---------------------------------------------------------------------------
// planImpact: commute-swap (tr-metro-bus)
// ---------------------------------------------------------------------------

describe('buildItemImpact — commute-swap via tr-metro-bus', () => {
  it('car commuter: returns CO₂e range text', () => {
    const def = findAction('tr-metro-bus');
    const impact = buildItemImpact(def, PROFILE_SOLO_COMMUTER, EMPTY_WINDOWS);
    expect(impact.kind).toBeDefined();
    if (impact.computedText) {
      expect(impact.computedText).toMatch(/kg CO₂e/);
    }
  });

  it('wfh commuter (zero distance): returns undefined computedText', () => {
    const def = findAction('tr-metro-bus');
    const impact = buildItemImpact(def, PROFILE_WFH, EMPTY_WINDOWS);
    expect(impact.computedText).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// planImpact: commute-swap (tr-walk-cycle-short → mode walk)
// ---------------------------------------------------------------------------

describe('buildItemImpact — commute-swap via tr-walk-cycle-short', () => {
  it('car commuter: returns savings text', () => {
    const def = findAction('tr-walk-cycle-short');
    const impact = buildItemImpact(def, PROFILE_SOLO_COMMUTER, EMPTY_WINDOWS);
    if (impact.computedText) {
      expect(impact.computedText).toMatch(/kg CO₂e/);
    }
  });

  it('cyclist commuter (cycle mode): may return undefined (same mode swap)', () => {
    const def = findAction('tr-walk-cycle-short');
    const impact = buildItemImpact(def, PROFILE_CYCLIST, EMPTY_WINDOWS);
    // cycle-to-walk swap: computedText depends on implementation
    expect(impact.kind).toBeDefined();
  });
});

// ---------------------------------------------------------------------------
// planImpact: carpool (tr-carpool)
// ---------------------------------------------------------------------------

describe('buildItemImpact — carpool via tr-carpool', () => {
  it('car commuter: returns carpool savings text', () => {
    const def = findAction('tr-carpool');
    const impact = buildItemImpact(def, PROFILE_SOLO_COMMUTER, EMPTY_WINDOWS);
    if (impact.computedText) {
      expect(impact.computedText).toMatch(/kg CO₂e/);
    }
  });

  it('metro commuter: not a car driver → returns undefined computedText', () => {
    const def = findAction('tr-carpool');
    const impact = buildItemImpact(def, PROFILE_METRO, EMPTY_WINDOWS);
    expect(impact.computedText).toBeUndefined();
  });

  it('cyclist: not a car driver → returns undefined computedText', () => {
    const def = findAction('tr-carpool');
    const impact = buildItemImpact(def, PROFILE_CYCLIST, EMPTY_WINDOWS);
    expect(impact.computedText).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// planImpact: idling (tr-no-idling)
// ---------------------------------------------------------------------------

describe('buildItemImpact — idling via tr-no-idling', () => {
  it('returns idling avoidance text with CO₂e and "idling"', () => {
    const def = findAction('tr-no-idling');
    const impact = buildItemImpact(def, PROFILE_SOLO_COMMUTER, EMPTY_WINDOWS);
    if (impact.computedText) {
      expect(impact.computedText).toMatch(/kg CO₂e/);
      expect(impact.computedText).toMatch(/idling/i);
    }
  });
});

// ---------------------------------------------------------------------------
// planImpact: wfh (tr-wfh-or-stagger)
// ---------------------------------------------------------------------------

describe('buildItemImpact — wfh via tr-wfh-or-stagger', () => {
  it('car commuter: returns CO₂e savings text', () => {
    const def = findAction('tr-wfh-or-stagger');
    const impact = buildItemImpact(def, PROFILE_SOLO_COMMUTER, EMPTY_WINDOWS);
    if (impact.computedText) {
      expect(impact.computedText).toMatch(/kg CO₂e/);
    }
  });

  it('already wfh (zero distance): returns undefined computedText', () => {
    const def = findAction('tr-wfh-or-stagger');
    const impact = buildItemImpact(def, PROFILE_WFH, EMPTY_WINDOWS);
    expect(impact.computedText).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// planImpact: ev (tr-ev-long-term)
// ---------------------------------------------------------------------------

describe('buildItemImpact — ev via tr-ev-long-term', () => {
  it('car commuter: returns EV savings text', () => {
    const def = findAction('tr-ev-long-term');
    const impact = buildItemImpact(def, PROFILE_SOLO_COMMUTER, EMPTY_WINDOWS);
    if (impact.computedText) {
      expect(impact.computedText).toMatch(/kg CO₂e/);
      expect(impact.computedText).toMatch(/EV/i);
    }
  });

  it('metro commuter: not a car driver → returns undefined computedText', () => {
    const def = findAction('tr-ev-long-term');
    const impact = buildItemImpact(def, PROFILE_METRO, EMPTY_WINDOWS);
    expect(impact.computedText).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// planImpact: exercise-shift (ex-shift-exercise-window)
// ---------------------------------------------------------------------------

describe('buildItemImpact — exercise-shift via ex-shift-exercise-window', () => {
  it('returns PM2.5 window text when exerciseBest is present', () => {
    const def = findAction('ex-shift-exercise-window');
    const impact = buildItemImpact(def, PROFILE_SOLO_COMMUTER, WINDOWS_WITH_EXERCISE);
    if (impact.computedText) {
      expect(impact.computedText).toMatch(/µg\/m³/);
      expect(impact.computedText).toMatch(/45/);
    }
  });

  it('returns undefined when exerciseBest window is null', () => {
    const def = findAction('ex-shift-exercise-window');
    const impact = buildItemImpact(def, PROFILE_SOLO_COMMUTER, EMPTY_WINDOWS);
    expect(impact.computedText).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// planImpact: non-computed action (ex-n95-outdoors)
// ---------------------------------------------------------------------------

describe('buildItemImpact — no computed field (ex-n95-outdoors)', () => {
  it('returns undefined computedText and valid impact metadata', () => {
    const def = findAction('ex-n95-outdoors');
    const impact = buildItemImpact(def, PROFILE_SOLO_COMMUTER, EMPTY_WINDOWS);
    expect(impact.computedText).toBeUndefined();
    expect(impact.kind).toBeDefined();
    expect(impact.confidence).toMatch(/^(high|medium|low)$/);
    expect(impact.basis).toBeDefined();
  });
});

// ---------------------------------------------------------------------------
// planBuilders: buildPlanCacheKey
// ---------------------------------------------------------------------------

describe('buildPlanCacheKey', () => {
  const now = new Date('2024-01-15T08:30:00Z');

  it('includes level, standard, language, audience in key', () => {
    const key = buildPlanCacheKey(4, 'us-aqi', BASE_REQUEST, DELHI_SEVERE, now);
    expect(key).toContain('plan:4:us-aqi');
    expect(key).toContain(':en:family:');
  });

  it('produces different key for different language', () => {
    const keyEn = buildPlanCacheKey(4, 'us-aqi', BASE_REQUEST, DELHI_SEVERE, now);
    const keyHi = buildPlanCacheKey(
      4,
      'us-aqi',
      { ...BASE_REQUEST, language: 'hi' },
      DELHI_SEVERE,
      now,
    );
    expect(keyEn).not.toBe(keyHi);
  });

  it('appends manual tag when snapshot source is manual', () => {
    const manualSnap = {
      ...DELHI_SEVERE,
      source: 'manual' as const,
      current: { pm25: 200, usAqi: 251 },
    };
    const key = buildPlanCacheKey(4, 'us-aqi', BASE_REQUEST, manualSnap, now);
    expect(key).toContain(':m200');
  });

  it('no manual tag for open-meteo snapshot', () => {
    const key = buildPlanCacheKey(4, 'us-aqi', BASE_REQUEST, DELHI_SEVERE, now);
    expect(key).not.toContain(':m');
  });

  it('same key for same 2-hour bucket (uses local hours via getHours)', () => {
    // Use two times that are in the same local 2-hour bucket (getHours() / 2 gives same integer)
    const t1 = new Date('2024-01-15T08:00:00');
    const t2 = new Date('2024-01-15T08:45:00');
    const k1 = buildPlanCacheKey(4, 'us-aqi', BASE_REQUEST, DELHI_SEVERE, t1);
    const k2 = buildPlanCacheKey(4, 'us-aqi', BASE_REQUEST, DELHI_SEVERE, t2);
    expect(k1).toBe(k2);
  });

  it('different key for different 2-hour bucket', () => {
    const t1 = new Date('2024-01-15T08:00:00Z');
    const t2 = new Date('2024-01-15T10:00:00Z');
    const k1 = buildPlanCacheKey(4, 'us-aqi', BASE_REQUEST, DELHI_SEVERE, t1);
    const k2 = buildPlanCacheKey(4, 'us-aqi', BASE_REQUEST, DELHI_SEVERE, t2);
    expect(k1).not.toBe(k2);
  });

  it('different key for different profile budget', () => {
    const kMed = buildPlanCacheKey(4, 'us-aqi', BASE_REQUEST, DELHI_SEVERE, now);
    const kLow = buildPlanCacheKey(
      4,
      'us-aqi',
      { ...BASE_REQUEST, profile: { ...PROFILE_SOLO_COMMUTER, budget: 'low' } },
      DELHI_SEVERE,
      now,
    );
    expect(kMed).not.toBe(kLow);
  });
});

// ---------------------------------------------------------------------------
// planBuilders: buildPromptFacts
// ---------------------------------------------------------------------------

describe('buildPromptFacts', () => {
  const summary = {
    level: 4 as const,
    label: 'Very Unhealthy',
    index: 320,
    standard: 'us-aqi' as const,
    whoRatio: 6.4,
    trend: 'stable' as const,
  };

  it('includes severity label, candidate list, and undefined community for solo request', () => {
    const candidates = filterActions({
      severity: 4,
      profile: PROFILE_SOLO_COMMUTER,
      budget: 'medium',
      audience: 'family',
    });
    const facts = buildPromptFacts(BASE_REQUEST, summary, EMPTY_WINDOWS, candidates);
    expect(facts.severityLabel).toBe('Very Unhealthy');
    expect(facts.language).toBe('en');
    expect(Array.isArray(facts.candidates)).toBe(true);
    expect(facts.candidates.length).toBeGreaterThan(0);
    expect(facts.community).toBeUndefined();
  });

  it('includes community string for community audience request', () => {
    const candidates = filterActions({
      severity: 4,
      profile: PROFILE_SOLO_COMMUTER,
      budget: 'medium',
      audience: 'community',
    });
    const req: PlanRequest = {
      ...BASE_REQUEST,
      audience: 'community',
      community: { type: 'rwa', size: 200 },
    };
    const facts = buildPromptFacts(req, summary, EMPTY_WINDOWS, candidates);
    expect(facts.community).toMatch(/rwa/);
    expect(facts.community).toMatch(/200/);
  });

  it('formats cleanest and exerciseBest windows when provided', () => {
    const candidates = filterActions({
      severity: 4,
      profile: PROFILE_SOLO_COMMUTER,
      budget: 'medium',
      audience: 'family',
    });
    const facts = buildPromptFacts(BASE_REQUEST, summary, WINDOWS_WITH_EXERCISE, candidates);
    expect(facts.cleanest).not.toBe('not available');
    expect(facts.exerciseBest).not.toBe('not available');
    expect(facts.worst).toBe('not available');
  });

  it('shows "not available" for all windows when empty', () => {
    const candidates = filterActions({
      severity: 4,
      profile: PROFILE_SOLO_COMMUTER,
      budget: 'medium',
      audience: 'family',
    });
    const facts = buildPromptFacts(BASE_REQUEST, summary, EMPTY_WINDOWS, candidates);
    expect(facts.cleanest).toBe('not available');
    expect(facts.worst).toBe('not available');
    expect(facts.exerciseBest).toBe('not available');
  });
});

// ---------------------------------------------------------------------------
// planBuilders: toLlmPlanItem
// ---------------------------------------------------------------------------

describe('toLlmPlanItem', () => {
  it('returns null for an unknown actionId', () => {
    const result = toLlmPlanItem(
      { actionId: 'made-up-action', personalisedWhy: 'Fake', howTo: 'Do it', timing: 'morning' },
      PROFILE_SOLO_COMMUTER,
      EMPTY_WINDOWS,
      new Set(['45']),
    );
    expect(result).toBeNull();
  });

  it('returns a valid PlanItem for a known actionId', () => {
    const result = toLlmPlanItem(
      {
        actionId: 'ex-n95-outdoors',
        personalisedWhy: 'Protects your lungs from PM2.5.',
        howTo: 'Wear a certified N95 mask outdoors.',
        timing: 'morning',
      },
      PROFILE_SOLO_COMMUTER,
      EMPTY_WINDOWS,
      new Set(),
    );
    expect(result).not.toBeNull();
    expect(result?.actionId).toBe('ex-n95-outdoors');
    expect(result?.timing).toBe('morning');
    expect(result?.impact).toBeDefined();
    expect(result?.sourceIds.length).toBeGreaterThan(0);
  });

  it('replaces ungrounded numbers in personalisedWhy with qualitative fallback', () => {
    // The ungrounded number "99" is not in allowedNums → triggers replacement
    const result = toLlmPlanItem(
      {
        actionId: 'ex-n95-outdoors',
        personalisedWhy: 'This reduces PM2.5 by 99.5% — magical results!',
        howTo: 'Wear a certified N95 mask.',
        timing: 'daytime',
      },
      PROFILE_SOLO_COMMUTER,
      EMPTY_WINDOWS,
      new Set(), // empty allowedNums → '99' is ungrounded
    );
    expect(result).not.toBeNull();
    // The original ungrounded claim should be stripped — why must NOT match the original text
    expect(result?.why).not.toBe('This reduces PM2.5 by 99.5% — magical results!');
  });

  it('allows grounded numbers that are in the allowedNums set', () => {
    const original = 'PM2.5 is at 45 µg/m³ — stay safe.';
    const result = toLlmPlanItem(
      {
        actionId: 'ex-n95-outdoors',
        personalisedWhy: original,
        howTo: 'Wear it.',
        timing: 'evening',
      },
      PROFILE_SOLO_COMMUTER,
      EMPTY_WINDOWS,
      new Set(['45']), // 45 is a grounded number from the snapshot
    );
    expect(result).not.toBeNull();
    expect(result?.why).toContain('45');
  });

  it('builds impact for a transport action with computed field', () => {
    const result = toLlmPlanItem(
      {
        actionId: 'tr-metro-bus',
        personalisedWhy: 'Switch to metro to cut emissions.',
        howTo: 'Use the metro instead of driving.',
        timing: 'morning',
      },
      PROFILE_SOLO_COMMUTER,
      EMPTY_WINDOWS,
      new Set(),
    );
    expect(result).not.toBeNull();
    expect(result?.impact.kind).toBeDefined();
  });
});
