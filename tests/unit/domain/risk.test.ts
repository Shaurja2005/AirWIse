import { describe, it, expect } from 'vitest';
import { assessRisk, personalLevel } from '../../../src/server/domain/risk.js';
import type { SeverityLevel } from '../../../src/shared/types.js';
import {
  PROFILE_SOLO_COMMUTER,
  PROFILE_FAMILY_WITH_CHILDREN,
  PROFILE_RESPIRATORY,
} from '../../fixtures/profiles.js';

describe('personalLevel', () => {
  it('no shift: level stays the same', () => {
    for (let s = 0; s <= 5; s++) expect(personalLevel(s as SeverityLevel, 0)).toBe(s);
  });
  it('shift=1: level increases by 1', () => {
    expect(personalLevel(2, 1)).toBe(3);
    expect(personalLevel(4, 1)).toBe(5);
  });
  it('shift=1 at level 5: capped at 5', () => {
    expect(personalLevel(5, 1)).toBe(5);
  });
});

describe('assessRisk', () => {
  it('solo adult: household equals base severity', () => {
    for (let s = 0 as SeverityLevel; s <= 5; s++) {
      const { household } = assessRisk(s, PROFILE_SOLO_COMMUTER, 'IN_NAQI');
      expect(household).toBe(s);
    }
  });

  it('family with children: household ≥ base severity', () => {
    const { household, groups } = assessRisk(2, PROFILE_FAMILY_WITH_CHILDREN, 'IN_NAQI');
    expect(household).toBeGreaterThanOrEqual(2);
    expect(groups.length).toBeGreaterThan(1);
  });

  it('respiratory profile: household is +1 of base at level 3', () => {
    const { household } = assessRisk(3, PROFILE_RESPIRATORY, 'IN_NAQI');
    expect(household).toBe(4);
  });

  it('groups array always includes general_adult', () => {
    const { groups } = assessRisk(1, PROFILE_SOLO_COMMUTER, 'US_AQI');
    expect(groups.some((g) => g.group === 'general_adult')).toBe(true);
  });

  it('household level never exceeds 5', () => {
    const { household } = assessRisk(5, PROFILE_FAMILY_WITH_CHILDREN, 'IN_NAQI');
    expect(household).toBeLessThanOrEqual(5);
  });

  it('every group has a label string', () => {
    const { groups } = assessRisk(3, PROFILE_FAMILY_WITH_CHILDREN, 'IN_NAQI');
    for (const g of groups) expect(typeof g.label).toBe('string');
  });
});
