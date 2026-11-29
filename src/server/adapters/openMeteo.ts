import { UPSTREAM_MAX_BYTES } from '../../shared/constants.js';
import { UpstreamError } from '../../shared/errors.js';
import type { AirCurrent, AirSnapshot, GeoResult, HourPoint } from '../../shared/types.js';
import { z } from 'zod';

export interface AirQualityProvider {
  geocode(query: string, signal: AbortSignal): Promise<GeoResult[]>;
  fetchSnapshot(lat: number, lon: number, signal: AbortSignal): Promise<AirSnapshot>;
}

const GEO_HOST = 'https://geocoding-api.open-meteo.com';
const AQ_HOST = 'https://air-quality-api.open-meteo.com';

const geoResultSchema = z.object({
  id: z.number(),
  name: z.string(),
  admin1: z.string().optional(),
  country: z.string(),
  country_code: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string(),
});

const geoResponseSchema = z.object({
  results: z.array(geoResultSchema).optional().default([]),
});

const aqCurrentSchema = z.object({
  us_aqi: z.number().optional(),
  pm10: z.number().optional(),
  pm2_5: z.number().optional(),
  carbon_monoxide: z.number().optional(),
  nitrogen_dioxide: z.number().optional(),
  sulphur_dioxide: z.number().optional(),
  ozone: z.number().optional(),
});

const aqHourlySchema = z.object({
  time: z.array(z.string()),
  pm2_5: z.array(z.number().nullable()),
  pm10: z.array(z.number().nullable()).optional(),
});

const aqResponseSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string(),
  current: aqCurrentSchema,
  hourly: aqHourlySchema,
});

/**
 * Fetches air quality and geocoding data from Open-Meteo's free APIs.
 * Times out per config and retries once on network errors or 5xx.
 * Maps provider JSON to internal types via zod; throws UpstreamError on failure.
 */
export class OpenMeteoProvider implements AirQualityProvider {
  private readonly timeoutMs: number;

  constructor(opts: { timeoutMs: number }) {
    this.timeoutMs = opts.timeoutMs;
  }

  /**
   * Geocodes a text query to up to 5 place results.
   * @param query - City or locality name, 2–80 chars.
   * @param signal - AbortSignal from the caller.
   */
  async geocode(query: string, signal: AbortSignal): Promise<GeoResult[]> {
    const url = new URL('/v1/search', GEO_HOST);
    url.searchParams.set('name', query);
    url.searchParams.set('count', '5');
    url.searchParams.set('language', 'en');
    url.searchParams.set('format', 'json');

    const raw = await this.fetch(url, signal);
    const parsed = geoResponseSchema.safeParse(raw);
    if (!parsed.success) throw new UpstreamError('Unexpected geocoding response shape.');

    return parsed.data.results.map((r) => ({
      id: r.id,
      name: r.name,
      admin1: r.admin1,
      country: r.country,
      countryCode: r.country_code,
      lat: r.latitude,
      lon: r.longitude,
      timezone: r.timezone,
    }));
  }

  /**
   * Fetches current and 48-h hourly PM2.5/PM10 for a coordinate.
   * @param lat - Latitude, −90 to 90.
   * @param lon - Longitude, −180 to 180.
   * @param signal - AbortSignal from the caller.
   */
  async fetchSnapshot(lat: number, lon: number, signal: AbortSignal): Promise<AirSnapshot> {
    const url = new URL('/v1/air-quality', AQ_HOST);
    url.searchParams.set('latitude', String(lat));
    url.searchParams.set('longitude', String(lon));
    url.searchParams.set(
      'current',
      'us_aqi,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone',
    );
    url.searchParams.set('hourly', 'pm10,pm2_5,us_aqi');
    url.searchParams.set('forecast_days', '2');
    url.searchParams.set('past_days', '1');
    url.searchParams.set('timezone', 'auto');

    const raw = await this.fetch(url, signal);
    const parsed = aqResponseSchema.safeParse(raw);
    if (!parsed.success) throw new UpstreamError('Unexpected air-quality response shape.');

    const { current, hourly, timezone } = parsed.data;
    const airCurrent: AirCurrent = {
      pm25: current.pm2_5 ?? 0,
      pm10: current.pm10,
      no2: current.nitrogen_dioxide,
      o3: current.ozone,
      co: current.carbon_monoxide,
      so2: current.sulphur_dioxide,
      usAqi: current.us_aqi,
    };

    const hourlyPoints: HourPoint[] = [];
    for (let i = 0; i < hourly.time.length; i++) {
      const time = hourly.time[i];
      const pm25 = hourly.pm2_5[i];
      if (time === undefined || pm25 === null || pm25 === undefined) continue;
      hourlyPoints.push({ time, pm25, pm10: hourly.pm10?.[i] ?? undefined });
    }

    return {
      location: { label: `${lat},${lon}`, lat, lon, timezone },
      fetchedAt: new Date().toISOString(),
      current: airCurrent,
      hourly: hourlyPoints,
      source: 'open-meteo',
    };
  }

  private async fetch(url: URL, signal: AbortSignal): Promise<unknown> {
    return this.fetchWithRetry(url, signal, 1);
  }

  private async fetchWithRetry(
    url: URL,
    signal: AbortSignal,
    retriesLeft: number,
  ): Promise<unknown> {
    const timeoutSignal = AbortSignal.timeout(this.timeoutMs);
    const combined = AbortSignal.any([signal, timeoutSignal]);
    let res: Response;

    try {
      res = await globalThis.fetch(url.toString(), { signal: combined });
    } catch (err: unknown) {
      if (retriesLeft > 0) {
        await jitter(500);
        return this.fetchWithRetry(url, signal, retriesLeft - 1);
      }
      const msg = err instanceof Error ? err.message : 'Network error';
      throw new UpstreamError(`Open-Meteo request failed: ${msg}`);
    }

    if (res.status >= 500 && retriesLeft > 0) {
      await jitter(500);
      return this.fetchWithRetry(url, signal, retriesLeft - 1);
    }

    if (!res.ok) {
      throw new UpstreamError(`Open-Meteo returned HTTP ${res.status}.`);
    }

    const text = await res.text();
    if (text.length > UPSTREAM_MAX_BYTES) {
      throw new UpstreamError('Open-Meteo response too large.');
    }

    try {
      return JSON.parse(text) as unknown;
    } catch {
      throw new UpstreamError('Open-Meteo returned non-JSON response.');
    }
  }
}

function jitter(baseMs: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, baseMs + Math.random() * baseMs));
}
