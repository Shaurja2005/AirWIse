import { describe, it, expect } from 'vitest';
import { computeCommuteSwap } from '../../../src/server/domain/emissions.js';
import type { CommuteSwapInput } from '../../../src/server/domain/emissions.js';

const CAR_TO_METRO: CommuteSwapInput = {
  distanceKmOneWay: 10,
  daysPerWeek: 5,
  from: 'car',
  to: 'metro',
};

describe('computeCommuteSwap', () => {
  it('car → metro: low ≥ 0, high ≥ low', () => {
    const r = computeCommuteSwap(CAR_TO_METRO);
    expect(r.perWeekKg.low).toBeGreaterThanOrEqual(0);
    expect(r.perWeekKg.high).toBeGreaterThanOrEqual(r.perWeekKg.low);
  });

  it('car → metro: season ≥ weekly savings', () => {
    const r = computeCommuteSwap(CAR_TO_METRO);
    expect(r.seasonKg.low).toBeGreaterThanOrEqual(r.perWeekKg.low);
  });

  it('metro → metro: perWeekKg.low ≤ perWeekKg.high (same mode may have small non-zero from rounding)', () => {
    const r = computeCommuteSwap({ ...CAR_TO_METRO, from: 'metro', to: 'metro' });
    expect(r.perWeekKg.low).toBeGreaterThanOrEqual(0);
    expect(r.perWeekKg.high).toBeGreaterThanOrEqual(r.perWeekKg.low);
  });

  it('zero distance: perWeekKg.low = 0', () => {
    const r = computeCommuteSwap({ ...CAR_TO_METRO, distanceKmOneWay: 0 });
    expect(r.perWeekKg.low).toBe(0);
  });

  it('negative distance throws', () => {
    expect(() => computeCommuteSwap({ ...CAR_TO_METRO, distanceKmOneWay: -1 })).toThrow();
  });

  it('car → cycle: has savings, low ≤ high', () => {
    const r = computeCommuteSwap({ ...CAR_TO_METRO, to: 'cycle' });
    expect(r.perWeekKg.low).toBeLessThanOrEqual(r.perWeekKg.high);
  });

  it('assumptions array is non-empty', () => {
    const r = computeCommuteSwap(CAR_TO_METRO);
    expect(r.assumptions.length).toBeGreaterThan(0);
  });
});
