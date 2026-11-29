import {
  ACTIVE_COMMUTE_ACTIVITY,
  COMMUTE_SPEED_KMH,
  ENCLOSED_COMMUTE_ACTIVITY,
  EXERCISE_ACTIVITY,
  HOME_ACTIVITY,
  HOURS_PER_DAY,
  IO_CLOSED,
  IO_PURIFIER,
  IO_WINDOWS_OPEN,
  IO_WINDOWS_SOMETIMES,
  MAX_COMMUTE_HOURS,
  MAX_EXERCISE_HOURS,
  N95_PROTECTION,
  PROTECTION_NONE,
  REDUCTION_PCT_MAX,
  REDUCTION_ROUND_PCT,
  SEVERITY_CLOSED_BASELINE,
} from '../../shared/constants.js';
import type { CommuteMode, Profile, SeverityLevel } from '../../shared/types.js';

export type BandName = 'low' | 'mid' | 'high';

export type SimEffect =
  | 'windows-closed-peak'
  | 'purifier'
  | 'n95-commute'
  | 'n95-exercise'
  | 'shift-exercise-window'
  | 'skip-outdoor-exercise'
  | 'wfh-day'
  | `commute-mode:${CommuteMode}`;

export interface ExposureInput {
  profile: Profile;
  pm25: number;
  severity: SeverityLevel;
  exerciseWindowPm25?: number;
  effects: readonly SimEffect[];
}

export interface ExposureResult {
  reductionPct: { low: number; mid: number; high: number };
  assumptions: string[];
}

const BANDS: BandName[] = ['low', 'mid', 'high'];

/**
 * Relative change in a daily PM2.5 dose proxy. Not a medical dose.
 * `low` ≤ `mid` ≤ `high`, each rounded to the nearest 5 percentage points.
 * A PM2.5 of 0 yields a 0% change (there is nothing to reduce).
 * @param input - Profile, outdoor PM2.5, severity, and selected effects.
 */
export function simulateExposure(input: ExposureInput): ExposureResult {
  const baseline = dose(input, 'mid', []);
  const raw = BANDS.map((band) => reduction(baseline, dose(input, band, input.effects)));
  const [low, mid, high] = [...raw].sort((a, b) => a - b);
  return {
    reductionPct: { low: low ?? 0, mid: mid ?? 0, high: high ?? 0 },
    assumptions: exposureAssumptions(),
  };
}

/**
 * Dose proxy for one uncertainty band. Exported for monotonicity tests.
 * Adding a protective effect never increases this number.
 * @param input - Scenario.
 * @param band - Uncertainty band. `high` means stronger protection.
 */
export function doseProxy(input: ExposureInput, band: BandName): number {
  return dose(input, band, input.effects);
}

/** Plain-language model assumptions shown beside the simulator. */
export function exposureAssumptions(): string[] {
  return [
    'This is a relative teaching model, not a personal medical estimate.',
    'The day is split into home, commute, and outdoor exercise. Breathing is higher during exercise.',
    'Indoors is a fraction of outdoor PM2.5. The fraction is lower with windows shut and a filter running.',
    'A well-fitted N95 or FFP2 mask cuts the commute and exercise terms. Cloth masks are not counted.',
    'The three percentages are a low, middle, and high case of the same actions.',
  ];
}

function reduction(baseline: number, planned: number): number {
  if (baseline <= 0) return 0;
  const pct = (1 - planned / baseline) * REDUCTION_PCT_MAX;
  const clamped = Math.min(REDUCTION_PCT_MAX, Math.max(0, pct));
  return Math.round(clamped / REDUCTION_ROUND_PCT) * REDUCTION_ROUND_PCT;
}

function dose(input: ExposureInput, band: BandName, effects: readonly SimEffect[]): number {
  const direct = rawDose(input, band, effects);
  if (!effects.some((item) => item.startsWith('commute-mode:'))) return direct;
  const rest = effects.filter((item) => !item.startsWith('commute-mode:'));
  return Math.min(direct, rawDose(input, band, rest));
}

function rawDose(input: ExposureInput, band: BandName, effects: readonly SimEffect[]): number {
  const pm = Number.isFinite(input.pm25) && input.pm25 > 0 ? input.pm25 : 0;
  const mode = modeAfter(input.profile.commuteMode, effects);
  const hours = hoursFor(input.profile, mode, effects);
  const homeIo = homeRatio(input.severity, band, effects);
  const exerciseIn = exerciseAir(pm, homeIo, input.exerciseWindowPm25, effects);
  return (
    hours.home * pm * homeIo * HOME_ACTIVITY +
    hours.commute * pm * commuteActivity(mode) * mask(effects, 'n95-commute', band) +
    hours.exercise * exerciseIn * EXERCISE_ACTIVITY * mask(effects, 'n95-exercise', band)
  );
}

function hoursFor(
  profile: Profile,
  mode: CommuteMode,
  effects: readonly SimEffect[],
): { home: number; commute: number; exercise: number } {
  const speed = COMMUTE_SPEED_KMH[mode];
  let commute = 0;
  if (!effects.includes('wfh-day') && mode !== 'wfh' && speed > 0 && profile.commuteKmOneWay > 0) {
    commute = Math.min(MAX_COMMUTE_HOURS, (2 * profile.commuteKmOneWay) / speed);
  }
  const exercise = Math.min(MAX_EXERCISE_HOURS, Math.max(0, profile.outdoorExerciseMinutes) / 60);
  const home = Math.max(0, HOURS_PER_DAY - commute - exercise);
  return { home, commute, exercise };
}

function homeRatio(severity: SeverityLevel, band: BandName, effects: readonly SimEffect[]): number {
  const baseline = severity >= SEVERITY_CLOSED_BASELINE ? IO_WINDOWS_SOMETIMES : IO_WINDOWS_OPEN;
  let ratio = baseline;
  if (effects.includes('windows-closed-peak')) ratio = Math.min(ratio, IO_CLOSED[band]);
  if (effects.includes('purifier')) ratio = Math.min(ratio, IO_PURIFIER[band]);
  return ratio;
}

function exerciseAir(
  pm: number,
  homeIo: number,
  windowPm: number | undefined,
  effects: readonly SimEffect[],
): number {
  if (effects.includes('skip-outdoor-exercise')) return pm * homeIo;
  if (!effects.includes('shift-exercise-window') || windowPm === undefined) return pm;
  return Math.min(pm, windowPm);
}

function mask(effects: readonly SimEffect[], effect: SimEffect, band: BandName): number {
  return effects.includes(effect) ? N95_PROTECTION[band] : PROTECTION_NONE;
}

function modeAfter(current: CommuteMode, effects: readonly SimEffect[]): CommuteMode {
  const swap = effects.find((item) => item.startsWith('commute-mode:'));
  if (!swap) return current;
  const mode = swap.slice('commute-mode:'.length) as CommuteMode;
  return mode in COMMUTE_SPEED_KMH ? mode : current;
}

function outdoorLike(mode: CommuteMode): boolean {
  return mode === 'walk' || mode === 'cycle' || mode === 'two-wheeler';
}

function commuteActivity(mode: CommuteMode): number {
  return outdoorLike(mode) ? ACTIVE_COMMUTE_ACTIVITY : ENCLOSED_COMMUTE_ACTIVITY;
}
