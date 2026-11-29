import { AQI_INDEX_MAX, AQI_INDEX_MIN, WHO_PM25_24H_UG_M3 } from '../../shared/constants.js';
import { ValidationError } from '../../shared/errors.js';
import type { AqiStandard, SeverityLevel } from '../../shared/types.js';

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

/**
 * Rejects concentrations that cannot be an air measurement.
 * @param value - Candidate concentration, µg/m³.
 * @param name - Field name used in the error.
 */
export function assertConcentration(value: number, name: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new ValidationError(`${name} must be a finite number of 0 or more.`);
  }
}

/**
 * Linear sub-index. Clamps to 0–500. At a shared breakpoint the lower band wins,
 * which matches the CPCB golden values (30 → 50, not a second 50 from the next band).
 * @param concentration - Pollutant concentration in the same unit as the bands.
 * @param bands - Ordered breakpoint table.
 */
export function subIndex(concentration: number, bands: readonly Breakpoint[]): number {
  assertConcentration(concentration, 'concentration');
  const last = bands[bands.length - 1];
  if (!last) throw new ValidationError('Breakpoint table is empty.');
  if (concentration >= last.bpHi) return last.iHi;
  const band = bands.find((item) => concentration <= item.bpHi);
  if (!band) return AQI_INDEX_MAX;
  return clampIndex(interpolate(concentration, band));
}

/**
 * Indian National AQI from PM2.5 and optional PM10, current-hour and therefore indicative.
 * @param pm25 - µg/m³, finite and ≥ 0.
 * @param pm10 - µg/m³ when the sensor reports it.
 */
export function naqiFromPm(pm25: number, pm10?: number): {
  index: number;
  level: SeverityLevel;
  dominantPollutant: 'pm25' | 'pm10';
} {
  const pm25Index = subIndex(pm25, NAQI_PM25_BANDS);
  const pm10Index = pm10 === undefined ? -1 : subIndex(pm10, NAQI_PM10_BANDS);
  const pm10Wins = pm10Index > pm25Index;
  const index = pm10Wins ? pm10Index : pm25Index;
  return {
    index,
    level: levelFromNaqi(index),
    dominantPollutant: pm10Wins ? 'pm10' : 'pm25',
  };
}

/**
 * US AQI from a PM2.5 concentration when the provider did not send `us_aqi`.
 * Truncates to 1 decimal, then rounds the index to the nearest integer.
 * @param pm25 - µg/m³.
 */
export function usAqiFromPm25(pm25: number): number {
  assertConcentration(pm25, 'pm25');
  const truncated = Math.trunc(pm25 * 10) / 10;
  return Math.round(subIndex(truncated, EPA_PM25_BANDS));
}

/** Maps an NAQI index to the 0–5 ladder. @param index - 0–500. */
export function levelFromNaqi(index: number): SeverityLevel {
  return levelFromBreaks(index, [50, 100, 200, 300, 400]);
}

/** Maps a US AQI value to the 0–5 ladder. @param index - 0–500. */
export function levelFromUsAqi(index: number): SeverityLevel {
  return levelFromBreaks(index, [50, 100, 150, 200, 300]);
}

/**
 * Default standard for a country. India uses NAQI; everyone else uses US AQI.
 * @param countryCode - ISO 3166-1 alpha-2, any case. Missing means US AQI.
 */
export function standardForCountry(countryCode: string | undefined): AqiStandard {
  return countryCode?.toUpperCase() === 'IN' ? 'IN_NAQI' : 'US_AQI';
}

/**
 * Ratio of a PM2.5 reading to the WHO 24-hour guideline (15 µg/m³), 1 decimal.
 * @param pm25 - µg/m³.
 */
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

function interpolate(concentration: number, band: Breakpoint): number {
  const span = band.bpHi - band.bpLo;
  if (span <= 0) return band.iHi;
  const raw = band.iLo + ((band.iHi - band.iLo) * (concentration - band.bpLo)) / span;
  return raw;
}

function clampIndex(value: number): number {
  return Math.min(AQI_INDEX_MAX, Math.max(AQI_INDEX_MIN, value));
}

function levelFromBreaks(index: number, breaks: readonly number[]): SeverityLevel {
  const capped = clampIndex(index);
  const found = breaks.findIndex((edge) => capped <= edge);
  return (found === -1 ? 5 : found) as SeverityLevel;
}
