import { describe, it, expect } from 'vitest';
import { findWindows } from '../../../src/server/domain/windows.js';
import type { HourPoint } from '../../../src/shared/types.js';

/** Generates hourly data starting at a given UTC hour. */
function makeHourly(count: number, startHourUtc: number, basePm25 = 50): HourPoint[] {
  return Array.from({ length: count }, (_, i) => ({
    time: new Date(Date.UTC(2024, 0, 15, startHourUtc + i)).toISOString(),
    pm25: basePm25 + i * 2,
  }));
}

describe('findWindows', () => {
  const now = new Date('2024-01-15T00:00:00.000Z');

  it('returns undefined when fewer than 6 valid points', () => {
    const result = findWindows(makeHourly(4, 0), now);
    expect(result).toBeUndefined();
  });

  it('returns windows object with enough hourly data', () => {
    const result = findWindows(makeHourly(24, 0), now);
    expect(result).toBeDefined();
  });

  it('cleanest window has lower mean PM2.5 than worst', () => {
    const result = findWindows(makeHourly(24, 0), now);
    if (result?.cleanest && result?.worst) {
      expect(result.cleanest.meanPm25).toBeLessThanOrEqual(result.worst.meanPm25);
    }
  });

  it('windows have start and end ISO strings', () => {
    const result = findWindows(makeHourly(24, 0), now);
    if (result?.cleanest) {
      expect(typeof result.cleanest.start).toBe('string');
      expect(typeof result.cleanest.end).toBe('string');
    }
  });

  it('no future data → returns undefined', () => {
    // Data in the past
    const pastNow = new Date('2024-01-16T00:00:00.000Z');
    const result = findWindows(makeHourly(24, 0), pastNow);
    expect(result).toBeUndefined();
  });

  it('empty hourly → undefined', () => {
    expect(findWindows([], now)).toBeUndefined();
  });
});
