/**
 * Typed fetch wrappers for all AirWise API endpoints.
 * Each function throws an Error with a user-friendly message on failure.
 */

import type {
  GeoResult,
  AirResponse,
  PlanResponse,
  PlanRequest,
  ChatResponse,
} from '../../shared/types.js';

const BASE = '';

/**
 * Geocode a search query to location results.
 * @param q - Search string (city name).
 * @param signal - AbortSignal to cancel the request.
 */
export async function geocode(q: string, signal: AbortSignal): Promise<GeoResult[]> {
  const url = `${BASE}/api/geocode?q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { signal });
  if (!res.ok) {
    throw new Error('Location search failed. Please try again.');
  }
  const data = (await res.json()) as { results: GeoResult[] };
  return data.results;
}

/**
 * Fetch current air quality for a lat/lon pair.
 * @param lat - Latitude.
 * @param lon - Longitude.
 * @param signal - AbortSignal to cancel the request.
 */
export async function getAir(lat: number, lon: number, signal: AbortSignal): Promise<AirResponse> {
  const url = `${BASE}/api/air?lat=${lat}&lon=${lon}`;
  const res = await fetch(url, { signal });
  if (!res.ok) {
    throw new Error('Could not fetch air quality data. Please try again.');
  }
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
  if (!res.ok) {
    throw new Error('Could not generate your plan. Please try again.');
  }
  return (await res.json()) as PlanResponse;
}

/** Chat turn shape for the API. */
interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

/** Chat request payload. */
interface ChatBody {
  language: string;
  contextSummary?: string;
  planActionTitles?: string[];
  turns: ChatTurn[];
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
  if (!res.ok) {
    throw new Error('Chat is unavailable right now. Please try again.');
  }
  return (await res.json()) as ChatResponse;
}
