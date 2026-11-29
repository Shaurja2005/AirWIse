import { describe, it, expect } from 'vitest';
import {
  doseProxy,
  simulateExposure,
  type SimEffect,
} from '../../../src/server/domain/exposure.js';
import {
  PROFILE_SOLO_COMMUTER,
  PROFILE_MAX_EXERCISE,
  PROFILE_WFH,
} from '../../fixtures/profiles.js';
import type { CommuteMode, Profile, SeverityLevel } from '../../../src/shared/types.js';

const NO_EFFECTS: readonly SimEffect[] = [];
const WITH_EFFECTS: readonly SimEffect[] = ['purifier', 'windows-closed-peak', 'n95-commute'];

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const MODES: CommuteMode[] = ['walk', 'cycle', 'two-wheeler', 'bus', 'metro', 'car', 'wfh'];
const ALL_EFFECTS: SimEffect[] = [
  'windows-closed-peak',
  'purifier',
  'n95-commute',
  'n95-exercise',
  'shift-exercise-window',
  'skip-outdoor-exercise',
  'wfh-day',
  'commute-mode:metro',
];

describe('simulateExposure', () => {
  it('low ≤ mid ≤ high always', () => {
    const r = simulateExposure({
      profile: PROFILE_SOLO_COMMUTER,
      pm25: 85,
      severity: 3,
      effects: WITH_EFFECTS,
    });
    expect(r.reductionPct.low).toBeLessThanOrEqual(r.reductionPct.mid);
    expect(r.reductionPct.mid).toBeLessThanOrEqual(r.reductionPct.high);
  });

  it('all reductionPct values in [0, 100]', () => {
    const r = simulateExposure({
      profile: PROFILE_SOLO_COMMUTER,
      pm25: 85,
      severity: 3,
      effects: WITH_EFFECTS,
    });
    expect(r.reductionPct.low).toBeGreaterThanOrEqual(0);
    expect(r.reductionPct.high).toBeLessThanOrEqual(100);
  });

  it('no effects: all reductionPct are 0', () => {
    const r = simulateExposure({
      profile: PROFILE_SOLO_COMMUTER,
      pm25: 85,
      severity: 3,
      effects: NO_EFFECTS,
    });
    expect(r.reductionPct).toEqual({ low: 0, mid: 0, high: 0 });
  });

  it('pm25=0: all reductionPct are 0', () => {
    const r = simulateExposure({
      profile: PROFILE_SOLO_COMMUTER,
      pm25: 0,
      severity: 0,
      effects: WITH_EFFECTS,
    });
    expect(r.reductionPct.low).toBe(0);
  });

  it('more effects → reductionPct.mid ≥ fewer effects', () => {
    const r1 = simulateExposure({
      profile: PROFILE_SOLO_COMMUTER,
      pm25: 85,
      severity: 3,
      effects: ['purifier'],
    });
    const r2 = simulateExposure({
      profile: PROFILE_SOLO_COMMUTER,
      pm25: 85,
      severity: 3,
      effects: WITH_EFFECTS,
    });
    expect(r2.reductionPct.mid).toBeGreaterThanOrEqual(r1.reductionPct.mid);
  });

  it('wfh profile with zero commute and zero exercise still handles indoor effects', () => {
    const r = simulateExposure({
      profile: PROFILE_WFH,
      pm25: 180,
      severity: 4,
      effects: ['purifier', 'windows-closed-peak'],
    });
    expect(r.reductionPct.mid).toBeGreaterThan(0);
  });

  it('skip-outdoor-exercise and shift-exercise-window reduce high-exercise dose', () => {
    const rShift = simulateExposure({
      profile: PROFILE_MAX_EXERCISE,
      pm25: 120,
      severity: 3,
      exerciseWindowPm25: 60,
      effects: ['shift-exercise-window'],
    });
    const rSkip = simulateExposure({
      profile: PROFILE_MAX_EXERCISE,
      pm25: 120,
      severity: 3,
      effects: ['skip-outdoor-exercise'],
    });
    expect(rShift.reductionPct.mid).toBeGreaterThan(0);
    expect(rSkip.reductionPct.mid).toBeGreaterThan(0);
  });

  it('property test: 220 seeded cases satisfy bounds, ordering, determinism, and monotonicity', () => {
    const rand = makeRng(42);
    for (let i = 0; i < 220; i++) {
      const mode = MODES[Math.floor(rand() * MODES.length)] ?? 'car';
      const profile: Profile = {
        ...PROFILE_SOLO_COMMUTER,
        commuteMode: mode,
        commuteKmOneWay: Math.floor(rand() * 80),
        outdoorExerciseMinutes: Math.floor(rand() * 120),
      };
      const pm25 = Math.floor(rand() * 400);
      const severity = Math.floor(rand() * 6) as SeverityLevel;
      const subset = ALL_EFFECTS.filter(() => rand() > 0.5);
      const superset = [...subset, 'purifier' as SimEffect];

      const r1 = simulateExposure({
        profile,
        pm25,
        severity,
        exerciseWindowPm25: pm25 * 0.6,
        effects: subset,
      });
      const r2 = simulateExposure({
        profile,
        pm25,
        severity,
        exerciseWindowPm25: pm25 * 0.6,
        effects: subset,
      });

      expect(r1.reductionPct).toEqual(r2.reductionPct);
      expect(r1.reductionPct.low).toBeGreaterThanOrEqual(0);
      expect(r1.reductionPct.high).toBeLessThanOrEqual(100);
      expect(r1.reductionPct.low).toBeLessThanOrEqual(r1.reductionPct.mid);
      expect(r1.reductionPct.mid).toBeLessThanOrEqual(r1.reductionPct.high);

      const dSub = doseProxy({ profile, pm25, severity, effects: subset }, 'mid');
      const dSup = doseProxy({ profile, pm25, severity, effects: superset }, 'mid');
      expect(dSup).toBeLessThanOrEqual(dSub);
    }
  });
});
