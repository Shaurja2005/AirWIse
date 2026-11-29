import {
  AQI_INDEX_MAX,
  AQI_INDEX_MIN,
  TREND_CHANGE_RATIO,
  TREND_NEXT_HOURS,
  TREND_PREVIOUS_HOURS,
  WHO_PM25_24H_UG_M3,
} from '../../shared/constants.js';
import { ValidationError } from '../../shared/errors.js';
import type {
  AirSnapshot,
  AqiStandard,
  HourPoint,
  SeverityLevel,
  SeveritySummary,
  Trend,
} from '../../shared/types.js';

/** One linear AQI breakpoint segment. Concentrations are µg/m³ except where noted. */
export interface Breakpoint {
  bpLo: number;
  bpHi: number;
  iLo: number;
  iHi: number;
}

/** CPCB NAQI PM2.5 bands, µg/m³. Source: cpcb-naqi. */
export const NAQI_PM25_BANDS: readonly Breakpoint[] = [
  { bpLo: 0, bpHi: 30, iLo: 0, iHi: 50 },
  { bpLo: 30, bpHi: 60, iLo: 50, iHi: 100 },
  { bpLo: 60, bpHi: 90, iLo: 100, iHi: 200 },
  { bpLo: 90, bpHi: 120, iLo: 200, iHi: 300 },
  { bpLo: 120, bpHi: 250, iLo: 300, iHi: 400 },
  { bpLo: 250, bpHi: 380, iLo: 400, iHi: 500 },
];

/** CPCB NAQI PM10 bands, µg/m³. Source: cpcb-naqi. */
export const NAQI_PM10_BANDS: readonly Breakpoint[] = [
  { bpLo: 0, bpHi: 50, iLo: 0, iHi: 50 },
  { bpLo: 50, bpHi: 100, iLo: 50, iHi: 100 },
  { bpLo: 100, bpHi: 250, iLo: 100, iHi: 200 },
  { bpLo: 250, bpHi: 350, iLo: 200, iHi: 300 },
  { bpLo: 350, bpHi: 430, iLo: 300, iHi: 400 },
  { bpLo: 430, bpHi: 510, iLo: 400, iHi: 500 },
];

/** EPA 24-hour PM2.5 bands, µg/m³. Source: epa-aqi-2026. */
export const EPA_PM25_BANDS: readonly Breakpoint[] = [
  { bpLo: 0, bpHi: 9, iLo: 0, iHi: 50 },
  { bpLo: 9.1, bpHi: 35.4, iLo: 51, iHi: 100 },
  { bpLo: 35.5, bpHi: 55.4, iLo: 101, iHi: 150 },
  { bpLo: 55.5, bpHi: 125.4, iLo: 151, iHi: 200 },
  { bpLo: 125.5, bpHi: 225.4, iLo: 201, iHi: 300 },
  { bpLo: 225.5, bpHi: 325.4, iLo: 301, iHi: 500 },
];

export const NAQI_LABELS = [
  'Good',
  'Satisfactory',
  'Moderate',
  'Poor',
  'Very Poor',
  'Severe',
] as const;
export const US_AQI_LABELS = [
  'Good',
  'Moderate',
  'Unhealthy for Sensitive Groups',
  'Unhealthy',
  'Very Unhealthy',
  'Hazardous',
] as const;
export const SEVERITY_ICONS = ['✔', '●', '▲', '◆', '✖', '⬣'] as const;

const MS_PER_HOUR = 3_600_000;

/** Rejects concentrations that cannot be an air measurement. @param value - Candidate concentration, µg/m³. @param name - Field name used in the error. */
export function assertConcentration(value: number, name: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new ValidationError(`${name} must be a finite number of 0 or more.`);
  }
}

/** Linear sub-index, clamped to 0–500. @param concentration - Pollutant concentration. @param bands - Breakpoint table. */
export function subIndex(concentration: number, bands: readonly Breakpoint[]): number {
  assertConcentration(concentration, 'concentration');
  const last = bands[bands.length - 1];
  if (!last) throw new ValidationError('Breakpoint table is empty.');
  if (concentration >= last.bpHi) return last.iHi;
  const band = bands.find((item) => concentration <= item.bpHi);
  if (!band) return AQI_INDEX_MAX;
  return clampIndex(interpolate(concentration, band));
}

/** Indian National AQI from PM2.5 and optional PM10 (indicative hourly). @param pm25 - µg/m³. @param pm10 - µg/m³ optional. */
export function naqiFromPm(
  pm25: number,
  pm10?: number,
): { index: number; level: SeverityLevel; dominantPollutant: 'pm25' | 'pm10' } {
  const pm25Index = subIndex(pm25, NAQI_PM25_BANDS);
  const pm10Index = pm10 === undefined ? -1 : subIndex(pm10, NAQI_PM10_BANDS);
  const pm10Wins = pm10Index > pm25Index;
  const index = pm10Wins ? pm10Index : pm25Index;
  return { index, level: levelFromNaqi(index), dominantPollutant: pm10Wins ? 'pm10' : 'pm25' };
}

/** US AQI from PM2.5 when provider omitted `us_aqi`. Truncates to 1 decimal, rounds index. @param pm25 - µg/m³. */
export function usAqiFromPm25(pm25: number): number {
  assertConcentration(pm25, 'pm25');
  const truncated = Math.trunc(pm25 * 10) / 10;
  return Math.round(subIndex(truncated, EPA_PM25_BANDS));
}

/** Inverse EPA PM2.5 approximation from US AQI (0–500) for manual AQI-only entry. @param aqi - US AQI. */
export function pm25FromUsAqi(aqi: number): number {
  assertConcentration(aqi, 'usAqi');
  const clamped = clampIndex(aqi);
  const band =
    EPA_PM25_BANDS.find((b) => clamped <= b.iHi) ?? EPA_PM25_BANDS[EPA_PM25_BANDS.length - 1];
  if (!band) return 0;
  const span = band.iHi - band.iLo;
  if (span <= 0) return band.bpHi;
  return (
    Math.round((band.bpLo + ((band.bpHi - band.bpLo) * (clamped - band.iLo)) / span) * 10) / 10
  );
}

/** Maps an NAQI index to the 0–5 ladder. @param index - 0–500. */
export function levelFromNaqi(index: number): SeverityLevel {
  return levelFromBreaks(index, [50, 100, 200, 300, 400]);
}

/** Maps a US AQI value to the 0–5 ladder. @param index - 0–500. */
export function levelFromUsAqi(index: number): SeverityLevel {
  return levelFromBreaks(index, [50, 100, 150, 200, 300]);
}

/** Default standard for a country. India uses NAQI; everyone else uses US AQI. @param countryCode - ISO alpha-2. */
export function standardForCountry(countryCode: string | undefined): AqiStandard {
  return countryCode?.toUpperCase() === 'IN' ? 'IN_NAQI' : 'US_AQI';
}

/** Ratio of PM2.5 to WHO 24-hour guideline (15 µg/m³), 1 decimal. @param pm25 - µg/m³. */
export function whoRatio(pm25: number): number {
  assertConcentration(pm25, 'pm25');
  return Math.round((pm25 / WHO_PM25_24H_UG_M3) * 10) / 10;
}

/** Short label for a level under the chosen standard. */
export function severityLabel(level: SeverityLevel, standard: AqiStandard): string {
  const labels = standard === 'IN_NAQI' ? NAQI_LABELS : US_AQI_LABELS;
  return labels[level];
}

/** Text icon that does not rely on colour. */
export function severityIcon(level: SeverityLevel): string {
  return SEVERITY_ICONS[level];
}

/** Computes improving/steady/worsening trend comparing next 6 h vs prior 3 h around `now`. @param hourly - Forecast series. @param now - Current time optional. */
export function computeTrend(hourly: HourPoint[], now?: Date): Trend {
  if (hourly.length < 6) return 'steady';
  const ref = now?.getTime();
  let recent: number[] = [];
  let future: number[] = [];
  if (ref !== undefined) {
    recent = hourly
      .filter((h) => inRange(h.time, ref - TREND_PREVIOUS_HOURS * MS_PER_HOUR, ref))
      .map((h) => h.pm25);
    future = hourly
      .filter((h) => inRange(h.time, ref, ref + TREND_NEXT_HOURS * MS_PER_HOUR))
      .map((h) => h.pm25);
  }
  if (recent.length === 0 || future.length === 0) {
    recent = hourly.slice(0, TREND_PREVIOUS_HOURS).map((h) => h.pm25);
    future = hourly
      .slice(TREND_PREVIOUS_HOURS, TREND_PREVIOUS_HOURS + TREND_NEXT_HOURS)
      .map((h) => h.pm25);
  }
  const avg = (arr: number[]): number => arr.reduce((s, v) => s + v, 0) / (arr.length || 1);
  const recentAvg = avg(recent);
  if (recentAvg <= 0) return 'steady';
  const diff = (avg(future) - recentAvg) / recentAvg;
  if (diff > TREND_CHANGE_RATIO) return 'worsening';
  if (diff < -TREND_CHANGE_RATIO) return 'improving';
  return 'steady';
}

/** Computes severity summary for a snapshot under a given standard. @param snapshot - Air snapshot. @param standard - AQI standard. @param now - Optional clock instant for trend. */
export function summarise(
  snapshot: AirSnapshot,
  standard: AqiStandard,
  now?: Date,
): SeveritySummary {
  const { pm25, pm10, usAqi } = snapshot.current;
  const computed =
    standard === 'IN_NAQI'
      ? naqiFromPm(pm25, pm10)
      : {
          index: usAqi ?? usAqiFromPm25(pm25),
          level: levelFromUsAqi(usAqi ?? usAqiFromPm25(pm25)),
          dominantPollutant: 'us_aqi' as const,
        };
  return {
    level: computed.level,
    label: severityLabel(computed.level, standard),
    index: Math.round(computed.index),
    standard,
    dominantPollutant: computed.dominantPollutant,
    whoRatio: whoRatio(pm25),
    trend: computeTrend(snapshot.hourly, now),
  };
}

function inRange(iso: string, startMs: number, endMs: number): boolean {
  const ms = Date.parse(iso);
  return Number.isFinite(ms) && ms >= startMs && ms < endMs;
}

function interpolate(concentration: number, band: Breakpoint): number {
  const span = band.bpHi - band.bpLo;
  if (span <= 0) return band.iHi;
  return band.iLo + ((band.iHi - band.iLo) * (concentration - band.bpLo)) / span;
}

function clampIndex(value: number): number {
  return Math.min(AQI_INDEX_MAX, Math.max(AQI_INDEX_MIN, value));
}

function levelFromBreaks(index: number, breaks: readonly number[]): SeverityLevel {
  const capped = clampIndex(index);
  const found = breaks.findIndex((edge) => capped <= edge);
  return (found === -1 ? 5 : found) as SeverityLevel;
}
