/**
 * Typed fetch wrappers for all AirWise API endpoints.
 * Each function throws an Error with a user-friendly message on failure.
 */

import type {
  GeoResult,
  AirResponse,
  AqiStandard,
  PlanResponse,
  PlanRequest,
  ChatResponse,
  Profile,
  Language,
  Range,
} from '../shared/types.js';

const BASE = '';

/**
 * Geocode a search query to location results.
 * @param q - Search string (city name).
 * @param signal - AbortSignal to cancel the request.
 */
export async function geocode(q: string, signal: AbortSignal): Promise<GeoResult[]> {
  const url = `${BASE}/api/geocode?q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error('Location search failed. Please try again.');
  const data = (await res.json()) as { results: GeoResult[] };
  return data.results;
}

/**
 * Fetch current air quality and 24-h forecast for a lat/lon pair.
 * @param lat - Latitude.
 * @param lon - Longitude.
 * @param signal - AbortSignal to cancel the request.
 * @param standard - Optional AQI standard override.
 */
export async function getAir(
  lat: number,
  lon: number,
  signal: AbortSignal,
  standard?: AqiStandard,
): Promise<AirResponse> {
  const stdParam = standard ? `&standard=${encodeURIComponent(standard)}` : '';
  const res = await fetch(`${BASE}/api/air?lat=${lat}&lon=${lon}${stdParam}`, { signal });
  if (!res.ok)
    throw new Error(
      'Could not fetch air quality data. You can enter a manual PM2.5 or AQI reading instead.',
    );
  return (await res.json()) as AirResponse;
}

/**
 * Fetch a personalised air-quality action plan.
 * @param body - PlanRequest payload.
 * @param signal - AbortSignal to cancel the request.
 */
export async function getPlan(body: PlanRequest, signal: AbortSignal): Promise<PlanResponse> {
  const res = await fetch(`${BASE}/api/plan`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok) throw new Error('Could not generate your plan. Please try again.');
  return (await res.json()) as PlanResponse;
}

/** Chat turn shape for the API. */
export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

/** Chat request payload matching chatRequestSchema. */
export interface ChatBody {
  location: { lat: number; lon: number; label: string; countryCode?: string; timezone?: string };
  profile: Profile;
  language: Language;
  planActionTitles?: string[];
  turns: ChatTurn[];
  standard?: AqiStandard;
}

/**
 * Send a chat turn to the AI assistant.
 * @param body - Chat request payload.
 * @param signal - AbortSignal to cancel the request.
 */
export async function sendChat(body: ChatBody, signal: AbortSignal): Promise<ChatResponse> {
  const res = await fetch(`${BASE}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok) throw new Error('Chat is unavailable right now. Please try again.');
  return (await res.json()) as ChatResponse;
}

export interface CommuteSwapBody {
  distanceKmOneWay: number;
  daysPerWeek: number;
  from: string;
  to: string;
  occupancyFrom?: number;
  occupancyTo?: number;
  weeks?: number;
}

export interface CommuteSwapResponse {
  perWeekKg: Range;
  seasonKg: Range;
  litresPetrolEquivalent: Range;
  assumptions: string[];
}

/** Computes weekly and seasonal CO2e savings for a commute swap. */
export async function computeCommute(
  body: CommuteSwapBody,
  signal: AbortSignal,
): Promise<CommuteSwapResponse> {
  const res = await fetch(`${BASE}/api/impact/commute`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok) throw new Error('Could not calculate commute savings.');
  return (await res.json()) as CommuteSwapResponse;
}

export interface ExposureBody {
  profile: Profile;
  pm25: number;
  severity: number;
  exerciseWindowPm25?: number;
  effects: string[];
}

export interface ExposureResponse {
  reductionPct: { low: number; mid: number; high: number };
  assumptions: string[];
}

/** Computes relative exposure reduction for toggled actions. */
export async function computeExposure(
  body: ExposureBody,
  signal: AbortSignal,
): Promise<ExposureResponse> {
  const res = await fetch(`${BASE}/api/impact/exposure`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok) throw new Error('Could not update exposure simulation.');
  return (await res.json()) as ExposureResponse;
}
