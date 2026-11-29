/**
 * Named thresholds and factors. Units are in the name. Source ids are in SOURCES.md.
 * Domain code imports these instead of embedding magic numbers.
 */

/** WHO 2021 air-quality guideline, 24-hour PM2.5, µg/m³. Source: who-aqg-2021. */
export const WHO_PM25_24H_UG_M3 = 15;

/** AQI index clamp. Source: cpcb-naqi, epa-aqi-2026. */
export const AQI_INDEX_MIN = 0;
export const AQI_INDEX_MAX = 500;

/** Trend heuristic: next-6h mean vs prior-3h mean. Source: airwise-trend-heuristic. */
export const TREND_CHANGE_RATIO = 0.15;
export const TREND_NEXT_HOURS = 6;
export const TREND_PREVIOUS_HOURS = 3;

/** Forecast window search. Source: airwise-window-spec. */
export const WINDOW_HOURS = 2;
export const WINDOW_LOOKAHEAD_H = 24;
export const WINDOW_MIN_VALID_HOURS = 6;
export const EXERCISE_WINDOW_START_H = 6;
export const EXERCISE_WINDOW_END_H = 20;
export const HOUR_MATCH_TOLERANCE_MS = 70 * 60 * 1000;

/** Exposure model. Hours and km/h. Source: airwise-exposure-model. */
export const HOURS_PER_DAY = 24;
export const MAX_COMMUTE_HOURS = 4;
export const MAX_EXERCISE_HOURS = 3;
export const HOME_ACTIVITY = 1;
export const ENCLOSED_COMMUTE_ACTIVITY = 1.2;
export const ACTIVE_COMMUTE_ACTIVITY = 1.5;
export const EXERCISE_ACTIVITY = 4;
export const IO_WINDOWS_OPEN = 0.9;
export const IO_WINDOWS_SOMETIMES = 0.75;
export const SEVERITY_CLOSED_BASELINE = 3;

/** Uncertainty bands for intervention strength. Source: airwise-exposure-model. */
export const IO_CLOSED = { low: 0.75, mid: 0.6, high: 0.45 } as const;
export const IO_PURIFIER = { low: 0.55, mid: 0.3, high: 0.15 } as const;
export const N95_PROTECTION = { low: 0.5, mid: 0.2, high: 0.1 } as const;
export const PROTECTION_NONE = 1;
export const REDUCTION_ROUND_PCT = 5;
export const REDUCTION_PCT_MAX = 100;

/** Commute speeds, km/h. Source: airwise-exposure-model. */
export const COMMUTE_SPEED_KMH = {
  walk: 5,
  cycle: 14,
  'two-wheeler': 25,
  bus: 18,
  metro: 30,
  car: 22,
  'electric-car': 22,
  wfh: 0,
} as const;

/** kg CO2e per passenger-km, low/high. Source: transport-factors-range. */
export const EMISSION_KG_PER_PKM = {
  walk: { low: 0, high: 0 },
  cycle: { low: 0, high: 0 },
  metro: { low: 0.02, high: 0.05 },
  bus: { low: 0.03, high: 0.08 },
  'two-wheeler': { low: 0.03, high: 0.06 },
  car: { low: 0.1, high: 0.2 },
  'electric-car': { low: 0.05, high: 0.12 },
  wfh: { low: 0, high: 0 },
} as const;

/** US EPA gasoline factor, kg CO2 per litre. Source: epa-ghg-gasoline. */
export const PETROL_KG_CO2_PER_LITRE = 2.35;

/** Passenger-car idle fuel use, litres per hour. Source: idle-fuel-range. */
export const IDLE_LITRES_PER_HOUR = { low: 0.6, high: 1.2 } as const;
export const MINUTES_PER_HOUR = 60;
export const IDLING_BLOCK_MINUTES = 10;

/** Input caps. Source: airwise-validation. */
export const MAX_COMMUTE_KM = 200;
export const MAX_COMMUTE_DAYS = 7;
export const DEFAULT_SEASON_WEEKS = 12;
export const ONE_WAY_TRIPS_PER_DAY = 2;

/** Cache rounding and negative TTL. Source: airwise-cache. */
export const COORD_CACHE_DECIMALS = 2;
export const COORD_LOG_DECIMALS = 1;
export const NEGATIVE_CACHE_TTL_MS = 30_000;
export const MS_PER_SECOND = 1000;

/** Action selection caps. Source: airwise-action-library. */
export const MAX_FAMILY_ACTIONS = 14;
export const MAX_COMMUNITY_ACTIONS = 12;
export const PLAN_ITEM_TARGET_MIN = 8;
export const MUST_INCLUDE_LEVEL = 3;
export const SHORT_TRIP_MAX_KM = 2;
export const METRO_MIN_KM = 3;
export const OUTDOOR_TRIP_MASK_MIN = 15;

/** Chat limits. Source: airwise-chat. */
export const CHAT_MAX_CHARS = 500;
export const CHAT_MAX_TURNS = 6;
export const CHAT_MAX_WORDS = 150;

/** Upstream response cap, bytes. Source: airwise-security. */
export const UPSTREAM_MAX_BYTES = 1_000_000;
export const JSON_BODY_LIMIT = '16kb';

/** Profile hash length, hex chars. */
export const PROFILE_HASH_HEX_CHARS = 16;

/** Air snapshot considered stale after this many minutes. */
export const SNAPSHOT_STALE_MINUTES = 15;

/** Personal risk shift. Source: airwise-risk-matrix. */
export const RISK_SHIFT_SENSITIVE = 1;
export const RISK_LEVEL_MAX = 5;

/** Budget and effort ranks for sorting (lower budget rank is cheaper). */
export const BUDGET_RANK = { free: 0, low: 1, medium: 2, high: 3 } as const;
export const USER_BUDGET_RANK = { low: 1, medium: 2, high: 3 } as const;
export const EFFORT_RANK = { easy: 0, moderate: 1, hard: 2 } as const;
