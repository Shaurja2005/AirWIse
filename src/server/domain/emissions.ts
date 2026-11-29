import {
  DEFAULT_SEASON_WEEKS,
  EMISSION_KG_PER_PKM,
  IDLE_LITRES_PER_HOUR,
  IDLING_BLOCK_MINUTES,
  MAX_COMMUTE_DAYS,
  MAX_COMMUTE_KM,
  MINUTES_PER_HOUR,
  ONE_WAY_TRIPS_PER_DAY,
  PETROL_KG_CO2_PER_LITRE,
} from '../../shared/constants.js';
import { ValidationError } from '../../shared/errors.js';
import type { CommuteMode, Range } from '../../shared/types.js';

export type EmissionMode = Exclude<CommuteMode, 'wfh'> | 'electric-car';

export interface CommuteSwapInput {
  distanceKmOneWay: number;
  daysPerWeek: number;
  from: EmissionMode;
  to: EmissionMode;
  occupancyFrom?: number;
  occupancyTo?: number;
  weeks?: number;
}

export interface CommuteSwapResult {
  perWeekKg: Range;
  seasonKg: Range;
  litresPetrolEquivalent: Range;
  assumptions: string[];
}

/**
 * Weekly and seasonal CO2e saved by changing commute mode, as a range.
 * Low saving pairs the low "from" factor with the high "to" factor. Negative savings clamp to 0.
 * Distance above 200 km and weeks-days above 7 are capped. Negative or non-finite inputs throw.
 * @param input - One-way distance, days, modes, and car occupancy.
 */
export function computeCommuteSwap(input: CommuteSwapInput): CommuteSwapResult {
  const distance = capFinite(input.distanceKmOneWay, MAX_COMMUTE_KM, 'distanceKmOneWay');
  const days = capFinite(input.daysPerWeek, MAX_COMMUTE_DAYS, 'daysPerWeek');
  const weeks = positiveOr(input.weeks, DEFAULT_SEASON_WEEKS);
  const occFrom = occupancy(input.from, input.occupancyFrom);
  const occTo = occupancy(input.to, input.occupancyTo);
  const perWeekKg = weeklyRange(distance, days, input.from, input.to, occFrom, occTo);
  const seasonKg = scale(perWeekKg, weeks);
  return {
    perWeekKg,
    seasonKg,
    litresPetrolEquivalent: scale(perWeekKg, 1 / PETROL_KG_CO2_PER_LITRE),
    assumptions: assumptions(input, occFrom, occTo, weeks),
  };
}

/**
 * CO2e avoided by not idling, computed from litres/hour × petrol kg/L.
 * @param minutes - Waiting time avoided. Negative values throw. Missing uses 10 minutes.
 */
export function computeIdlingAvoided(minutes = IDLING_BLOCK_MINUTES): Range {
  const block = capFinite(minutes, 24 * MINUTES_PER_HOUR, 'minutes');
  const hours = block / MINUTES_PER_HOUR;
  return {
    low: round3(IDLE_LITRES_PER_HOUR.low * hours * PETROL_KG_CO2_PER_LITRE),
    high: round3(IDLE_LITRES_PER_HOUR.high * hours * PETROL_KG_CO2_PER_LITRE),
  };
}

function weeklyRange(
  distance: number,
  days: number,
  from: EmissionMode,
  to: EmissionMode,
  occFrom: number,
  occTo: number,
): Range {
  const trips = ONE_WAY_TRIPS_PER_DAY * distance * days;
  const fromF = EMISSION_KG_PER_PKM[from];
  const toF = EMISSION_KG_PER_PKM[to];
  const low = Math.max(0, fromF.low / occFrom - toF.high / occTo);
  const high = Math.max(0, fromF.high / occFrom - toF.low / occTo);
  return { low: round3(trips * low), high: round3(trips * Math.max(low, high)) };
}

function occupancy(mode: EmissionMode, value: number | undefined): number {
  if (mode !== 'car' && mode !== 'electric-car') return 1;
  const occ = value ?? 1;
  if (!Number.isFinite(occ) || occ < 1 || occ > 8) {
    throw new ValidationError('Car occupancy must be from 1 to 8.');
  }
  return occ;
}

function capFinite(value: number, max: number, name: string): number {
  if (!Number.isFinite(value) || value < 0) {
    throw new ValidationError(`${name} must be a finite number of 0 or more.`);
  }
  return Math.min(value, max);
}

function positiveOr(value: number | undefined, fallback: number): number {
  if (value === undefined) return fallback;
  if (!Number.isFinite(value) || value <= 0 || value > 52) {
    throw new ValidationError('weeks must be from 1 to 52.');
  }
  return value;
}

function scale(range: Range, factor: number): Range {
  return { low: round3(range.low * factor), high: round3(range.high * factor) };
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function assumptions(
  input: CommuteSwapInput,
  occFrom: number,
  occTo: number,
  weeks: number,
): string[] {
  return [
    'Factors are a wide kg CO2e per passenger-km range, not a measured inventory for your city.',
    'The week counts the trip both ways.',
    `Car occupancy used: ${occFrom} now, ${occTo} after. Bus, metro, and two-wheeler factors are already per person.`,
    `Season length: ${weeks} weeks. Petrol equivalence uses ${PETROL_KG_CO2_PER_LITRE} kg CO2 per litre.`,
    `Modes: ${input.from} to ${input.to}.`,
  ];
}
