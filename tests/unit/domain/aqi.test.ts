import { describe, it, expect } from 'vitest';
import {
  naqiFromPm,
  usAqiFromPm25,
  levelFromNaqi,
  levelFromUsAqi,
  standardForCountry,
  whoRatio,
  severityLabel,
  severityIcon,
} from '../../../src/server/domain/aqi.js';
import { ValidationError } from '../../../src/shared/errors.js';

describe('naqiFromPm — NAQI golden values (PM2.5, µg/m³)', () => {
  it.each([
    [0, 0],
    [15, 0],
    [30, 0], // band 0: 0–30
    [31, 1],
    [45, 1],
    [60, 1], // band 1: 30–60
    [61, 2],
    [75, 2],
    [90, 2], // band 2: 60–90
    [91, 3],
    [105, 3],
    [120, 3], // band 3: 90–120
    [121, 4],
    [185, 4],
    [250, 4], // band 4: 120–250
    [251, 5],
    [300, 5],
    [380, 5], // band 5: 250–380
  ] as [number, number][])('PM2.5=%d → level %d', (pm25, expected) => {
    const { level } = naqiFromPm(pm25, 0);
    expect(level).toBe(expected);
  });
});

describe('naqiFromPm — NAQI golden values (PM10, µg/m³)', () => {
  it.each([
    [0, 0],
    [25, 0],
    [50, 0], // band 0: 0–50
    [51, 1],
    [75, 1],
    [100, 1], // band 1: 50–100
    [101, 2],
    [175, 2],
    [250, 2], // band 2: 100–250
    [251, 3],
    [300, 3],
    [350, 3], // band 3: 250–350
    [351, 4],
    [390, 4],
    [430, 4], // band 4: 350–430
    [431, 5],
    [480, 5], // band 5: 430–510
  ] as [number, number][])('PM10=%d → level %d', (pm10, expected) => {
    const { level } = naqiFromPm(0, pm10);
    expect(level).toBe(expected);
  });
});

describe('usAqiFromPm25', () => {
  it('PM2.5=0 → AQI 0', () => expect(usAqiFromPm25(0)).toBe(0));
  it('PM2.5=9 → AQI ≤50', () => expect(usAqiFromPm25(9)).toBeLessThanOrEqual(50));
  it('PM2.5=35 → AQI ≤100', () => expect(usAqiFromPm25(35)).toBeLessThanOrEqual(100));
  it('PM2.5=55 → AQI >100', () => expect(usAqiFromPm25(55)).toBeGreaterThan(100));
  it('PM2.5=125 → AQI >150', () => expect(usAqiFromPm25(125)).toBeGreaterThan(150));
});

describe('levelFromNaqi', () => {
  it.each([
    [0, 0],
    [50, 0],
    [51, 1],
    [100, 1],
    [101, 2],
    [200, 2],
    [201, 3],
    [300, 3],
    [301, 4],
    [400, 4],
    [401, 5],
    [500, 5],
  ] as [number, number][])('NAQI=%d → level %d', (idx, exp) =>
    expect(levelFromNaqi(idx)).toBe(exp),
  );
});

describe('levelFromUsAqi', () => {
  it.each([
    [0, 0],
    [50, 0],
    [51, 1],
    [100, 1],
    [101, 2],
    [150, 2],
    [151, 3],
    [200, 3],
    [201, 4],
    [300, 4],
    [301, 5],
    [500, 5],
  ] as [number, number][])('US AQI=%d → level %d', (idx, exp) =>
    expect(levelFromUsAqi(idx)).toBe(exp),
  );
});

describe('standardForCountry', () => {
  it('IN → IN_NAQI', () => expect(standardForCountry('IN')).toBe('IN_NAQI'));
  it('in (lowercase) → IN_NAQI', () => expect(standardForCountry('in')).toBe('IN_NAQI'));
  it('US → US_AQI', () => expect(standardForCountry('US')).toBe('US_AQI'));
  it('undefined → US_AQI', () => expect(standardForCountry(undefined)).toBe('US_AQI'));
  it('GB → US_AQI', () => expect(standardForCountry('GB')).toBe('US_AQI'));
});

describe('whoRatio', () => {
  // WHO 24-h guideline = 15 µg/m³
  it('PM2.5=15 → ratio ~1.0', () => expect(whoRatio(15)).toBeCloseTo(1.0, 1));
  it('PM2.5=30 → ratio ~2.0', () => expect(whoRatio(30)).toBeCloseTo(2.0, 1));
  it('PM2.5=0 → ratio 0', () => expect(whoRatio(0)).toBe(0));
});

describe('severityLabel', () => {
  it('level 0 IN_NAQI → Good', () => expect(severityLabel(0, 'IN_NAQI')).toBe('Good'));
  it('level 5 IN_NAQI → Severe', () => expect(severityLabel(5, 'IN_NAQI')).toBe('Severe'));
  it('level 0 US_AQI → Good', () => expect(severityLabel(0, 'US_AQI')).toBe('Good'));
  it('level 5 US_AQI → Hazardous', () => expect(severityLabel(5, 'US_AQI')).toBe('Hazardous'));
});

describe('severityIcon', () => {
  it('returns a non-empty string for each level', () => {
    for (let l = 0; l <= 5; l++) {
      expect(severityIcon(l as 0 | 1 | 2 | 3 | 4 | 5).length).toBeGreaterThan(0);
    }
  });
});

describe('assertConcentration (via naqiFromPm)', () => {
  it('negative PM2.5 throws ValidationError', () => {
    expect(() => naqiFromPm(-1, 0)).toThrow(ValidationError);
  });
  it('NaN PM2.5 throws ValidationError', () => {
    expect(() => naqiFromPm(NaN, 0)).toThrow(ValidationError);
  });
});
