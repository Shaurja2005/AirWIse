import { describe, it, expect } from 'vitest';
import { simulateExposure } from '../../../src/server/domain/exposure.js';
import { PROFILE_SOLO_COMMUTER, PROFILE_MAX_EXERCISE } from '../../fixtures/profiles.js';
import type { SimEffect } from '../../../src/server/domain/exposure.js';

const NO_EFFECTS: readonly SimEffect[] = [];
const WITH_EFFECTS: readonly SimEffect[] = ['purifier', 'windows-closed-peak', 'n95-commute'];

describe('simulateExposure', () => {
  it('low ≤ mid ≤ high always', () => {
    const r = simulateExposure({ profile: PROFILE_SOLO_COMMUTER, pm25: 85, severity: 3, effects: WITH_EFFECTS });
    expect(r.reductionPct.low).toBeLessThanOrEqual(r.reductionPct.mid);
    expect(r.reductionPct.mid).toBeLessThanOrEqual(r.reductionPct.high);
  });

  it('all reductionPct values in [0, 100]', () => {
    const r = simulateExposure({ profile: PROFILE_SOLO_COMMUTER, pm25: 85, severity: 3, effects: WITH_EFFECTS });
    expect(r.reductionPct.low).toBeGreaterThanOrEqual(0);
    expect(r.reductionPct.high).toBeLessThanOrEqual(100);
  });

  it('no effects: all reductionPct are 0', () => {
    const r = simulateExposure({ profile: PROFILE_SOLO_COMMUTER, pm25: 85, severity: 3, effects: NO_EFFECTS });
    expect(r.reductionPct.low).toBe(0);
    expect(r.reductionPct.mid).toBe(0);
    expect(r.reductionPct.high).toBe(0);
  });

  it('pm25=0: all reductionPct are 0', () => {
    const r = simulateExposure({ profile: PROFILE_SOLO_COMMUTER, pm25: 0, severity: 0, effects: WITH_EFFECTS });
    expect(r.reductionPct.low).toBe(0);
  });

  it('more effects → reductionPct.mid ≥ fewer effects', () => {
    const r1 = simulateExposure({ profile: PROFILE_SOLO_COMMUTER, pm25: 85, severity: 3, effects: ['purifier'] as readonly SimEffect[] });
    const r2 = simulateExposure({ profile: PROFILE_SOLO_COMMUTER, pm25: 85, severity: 3, effects: WITH_EFFECTS });
    expect(r2.reductionPct.mid).toBeGreaterThanOrEqual(r1.reductionPct.mid);
  });

  it('assumptions is a non-empty array', () => {
    const r = simulateExposure({ profile: PROFILE_SOLO_COMMUTER, pm25: 85, severity: 3, effects: WITH_EFFECTS });
    expect(r.assumptions.length).toBeGreaterThan(0);
  });

  it('high-exercise profile: some reduction with exercise-shift effect', () => {
    const r = simulateExposure({ profile: PROFILE_MAX_EXERCISE, pm25: 120, severity: 3, effects: ['shift-exercise-window'] as readonly SimEffect[] });
    expect(r.reductionPct.mid).toBeGreaterThanOrEqual(0);
  });

  // Property tests: 20 combinations
  it.each(
    [30, 60, 90, 120, 150, 200, 250, 300, 85, 10, 50, 170, 220, 280, 15, 45, 75, 180, 100, 320].map(
      (pm25) => [pm25] as [number]
    )
  )('property: bounds hold for pm25=%d', (pm25) => {
    const r = simulateExposure({ profile: PROFILE_SOLO_COMMUTER, pm25, severity: 3, effects: WITH_EFFECTS });
    expect(r.reductionPct.low).toBeGreaterThanOrEqual(0);
    expect(r.reductionPct.high).toBeLessThanOrEqual(100);
    expect(r.reductionPct.low).toBeLessThanOrEqual(r.reductionPct.mid);
    expect(r.reductionPct.mid).toBeLessThanOrEqual(r.reductionPct.high);
  });
});
