import {
  EXERCISE_WINDOW_END_H,
  EXERCISE_WINDOW_START_H,
  HOUR_MATCH_TOLERANCE_MS,
  WINDOW_HOURS,
  WINDOW_LOOKAHEAD_H,
  WINDOW_MIN_VALID_HOURS,
} from '../../shared/constants.js';
import type { HourPoint, TimeWindow, Windows } from '../../shared/types.js';

const MS_PER_HOUR = 60 * 60 * 1000;

interface TimedPoint {
  time: string;
  epoch: number;
  hour: number;
  pm25: number;
}

/**
 * Cleanest and worst 2-hour means in the next 24 hours, plus an exercise window
 * limited to local 06:00–20:00. Returns undefined fields when fewer than 6 hours are valid.
 * Ties go to the earliest window. Does not read the system clock.
 * @param hourly - ISO timestamps that include a numeric offset or `Z`.
 * @param now - Injected current instant.
 */
export function findWindows(hourly: HourPoint[], now: Date): Windows | undefined {
  const points = validPoints(hourly, now);
  if (points.length < WINDOW_MIN_VALID_HOURS) return undefined;
  const windows = pairWindows(points);
  const cleanest = pick(windows, 'min');
  const worst = pick(windows, 'max');
  const exercise = pick(
    windows.filter((item) => inExerciseHours(item)),
    'min',
  );
  return { cleanest, worst, exerciseBest: exercise };
}

function validPoints(hourly: HourPoint[], now: Date): TimedPoint[] {
  const start = now.getTime();
  const end = start + WINDOW_LOOKAHEAD_H * MS_PER_HOUR;
  const parsed: TimedPoint[] = [];
  for (const point of hourly) {
    const timed = parsePoint(point);
    if (!timed) continue;
    if (timed.epoch >= start && timed.epoch < end) parsed.push(timed);
  }
  parsed.sort((a, b) => a.epoch - b.epoch);
  return parsed;
}

function parsePoint(point: HourPoint): TimedPoint | undefined {
  if (!Number.isFinite(point.pm25)) return undefined;
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/.exec(point.time);
  if (!match?.[2] || !/[zZ]|[+-]\d{2}:\d{2}$/.test(point.time)) return undefined;
  const epoch = Date.parse(point.time);
  if (!Number.isFinite(epoch)) return undefined;
  return { time: point.time, epoch, hour: Number(match[2]), pm25: point.pm25 };
}

function pairWindows(points: TimedPoint[]): TimeWindow[] {
  const windows: TimeWindow[] = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const left = points[i];
    const right = points[i + 1];
    if (!left || !right) continue;
    const gap = right.epoch - left.epoch;
    if (gap <= 0 || gap > HOUR_MATCH_TOLERANCE_MS) continue;
    windows.push({
      start: left.time,
      end: right.time,
      meanPm25: (left.pm25 + right.pm25) / WINDOW_HOURS,
    });
  }
  return windows;
}

function pick(windows: TimeWindow[], mode: 'min' | 'max'): TimeWindow | undefined {
  return windows.reduce<TimeWindow | undefined>((best, item) => {
    if (!best) return item;
    const better = mode === 'min' ? item.meanPm25 < best.meanPm25 : item.meanPm25 > best.meanPm25;
    return better ? item : best;
  }, undefined);
}

function inExerciseHours(window: TimeWindow): boolean {
  const start = hourOf(window.start);
  const end = hourOf(window.end);
  if (start === undefined || end === undefined) return false;
  return start >= EXERCISE_WINDOW_START_H && end <= EXERCISE_WINDOW_END_H;
}

function hourOf(iso: string): number | undefined {
  const match = /T(\d{2}):/.exec(iso);
  return match?.[1] ? Number(match[1]) : undefined;
}
