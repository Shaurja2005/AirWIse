import { describe, it, expect } from 'vitest';
import {
  ACTION_LIBRARY,
  filterActions,
  buildFallbackActionIds,
} from '../../../src/server/domain/knowledge/actionLibrary.js';
import { SOURCES } from '../../../src/server/domain/knowledge/sources.js';
import { PROFILE_SOLO_COMMUTER, PROFILE_FAMILY_WITH_CHILDREN } from '../../fixtures/profiles.js';

describe('ACTION_LIBRARY integrity', () => {
  it('has at least 20 entries', () => {
    expect(ACTION_LIBRARY.length).toBeGreaterThanOrEqual(20);
  });

  it('all IDs are unique', () => {
    const ids = ACTION_LIBRARY.map((a) => a.id);
    expect(new Set(ids).size).toBe(ACTION_LIBRARY.length);
  });

  it('every entry has required fields', () => {
    for (const action of ACTION_LIBRARY) {
      expect(typeof action.id).toBe('string');
      expect(typeof action.titleEn).toBe('string');
      expect(typeof action.category).toBe('string');
      expect(typeof action.effort).toBe('string');
      expect(typeof action.budgetTier).toBe('string');
      expect(Array.isArray(action.when)).toBe(true);
      expect(Array.isArray(action.effects)).toBe(true);
      expect(Array.isArray(action.sourceIds)).toBe(true);
    }
  });

  it('every entry impact has kind, reduces, confidence, basis', () => {
    for (const action of ACTION_LIBRARY) {
      expect(typeof action.impact.kind).toBe('string');
      expect(typeof action.impact.reduces).toBe('string');
      expect(typeof action.impact.confidence).toBe('string');
      expect(typeof action.impact.basis).toBe('string');
    }
  });

  it('every sourceId resolves in SOURCES registry', () => {
    const sourceSet = new Set(Object.keys(SOURCES));
    for (const action of ACTION_LIBRARY) {
      for (const sid of action.sourceIds) {
        expect(
          sourceSet.has(sid),
          `Source "${sid}" in action "${action.id}" not found in SOURCES`,
        ).toBe(true);
      }
    }
  });
});

describe('filterActions', () => {
  it('returns non-empty array for severity 3', () => {
    const result = filterActions({
      severity: 3,
      profile: PROFILE_SOLO_COMMUTER,
      budget: 'medium',
      audience: 'family',
    });
    expect(result.length).toBeGreaterThan(0);
  });

  it('returns subset of ACTION_LIBRARY', () => {
    const result = filterActions({
      severity: 2,
      profile: PROFILE_FAMILY_WITH_CHILDREN,
      budget: 'low',
      audience: 'family',
    });
    const ids = new Set(ACTION_LIBRARY.map((a) => a.id));
    for (const r of result) expect(ids.has(r.id)).toBe(true);
  });
});

describe('buildFallbackActionIds', () => {
  it('returns non-empty array for severity ≥ 1', () => {
    const candidates = filterActions({
      severity: 2,
      profile: PROFILE_SOLO_COMMUTER,
      budget: 'medium',
      audience: 'family',
    });
    const ids = buildFallbackActionIds(candidates, 2);
    expect(ids.length).toBeGreaterThan(0);
  });

  it('all returned IDs are in candidates', () => {
    const candidates = filterActions({
      severity: 3,
      profile: PROFILE_SOLO_COMMUTER,
      budget: 'medium',
      audience: 'family',
    });
    const ids = buildFallbackActionIds(candidates, 3);
    const candIds = new Set(candidates.map((c) => c.id));
    for (const id of ids) expect(candIds.has(id)).toBe(true);
  });
});
