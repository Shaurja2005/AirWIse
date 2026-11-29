/** Air quality service — caches provider calls and enriches snapshots. */

import {
  levelFromUsAqi,
  naqiFromPm,
  severityLabel,
  standardForCountry,
  whoRatio,
  usAqiFromPm25,
} from '../domain/aqi.js';
import type { MemoryCache } from '../adapters/memoryCache.js';
import type { AirQualityProvider } from '../adapters/openMeteo.js';
import type { AirResponse, AirSnapshot, SeveritySummary, Trend } from '../../shared/types.js';
import {
  COORD_CACHE_DECIMALS,
  TREND_CHANGE_RATIO,
} from '../../shared/constants.js';
import type { Logger } from '../logger.js';

/**
 * Wraps the AQ provider with caching and severity enrichment.
 * Cache key is rounded to ~1 km; in-flight requests are coalesced.
 */
export class AirQualityService {
  constructor(
    private readonly provider: AirQualityProvider,
    private readonly cache: MemoryCache<AirSnapshot>,
    private readonly logger: Logger,
  ) {}

  /**
   * Returns a fresh or cached air snapshot for the given coordinates.
   * @param lat - Latitude, clamped to [-90, 90].
   * @param lon - Longitude, clamped to [-180, 180].
   */
  async getSnapshot(lat: number, lon: number): Promise<AirSnapshot> {
    const key = `air:${lat.toFixed(COORD_CACHE_DECIMALS)}:${lon.toFixed(COORD_CACHE_DECIMALS)}`;
    const signal = AbortSignal.timeout(10_000);
    return this.cache.getOrLoad(key, () => {
      this.logger.debug({ key }, 'AQ cache miss — fetching from provider');
      return this.provider.fetchSnapshot(lat, lon, signal);
    });
  }

  /**
   * Builds an AirResponse (the API surface) from a raw snapshot.
   * @param snapshot - Raw provider data.
   * @param countryCode - For selecting AQI standard.
   */
  static toAirResponse(snapshot: AirSnapshot, countryCode?: string): AirResponse {
    const standard = standardForCountry(countryCode ?? snapshot.location.countryCode);
    const pm25 = snapshot.current.pm25;
    const pm10 = snapshot.current.pm10;

    const { index, level, dominantPollutant } =
      standard === 'IN_NAQI'
        ? naqiFromPm(pm25, pm10)
        : {
            index: snapshot.current.usAqi ?? usAqiFromPm25(pm25),
            level: levelFromUsAqi(snapshot.current.usAqi ?? usAqiFromPm25(pm25)),
            dominantPollutant: 'us_aqi' as const,
          };

    const trend = computeTrend(snapshot);

    const summary: SeveritySummary = {
      level,
      label: severityLabel(level, standard),
      index,
      standard,
      dominantPollutant,
      whoRatio: whoRatio(pm25),
      trend,
    };

    return {
      location: {
        ...snapshot.location,
        countryCode: snapshot.location.countryCode ?? countryCode,
      },
      fetchedAt: snapshot.fetchedAt,
      current: snapshot.current,
      hourly: snapshot.hourly,
      summary,
    };
  }
}

function computeTrend(snapshot: AirSnapshot): Trend {
  const hourly = snapshot.hourly;
  if (hourly.length < 6) return 'steady';
  const recent = hourly.slice(0, 3).map((h) => h.pm25);
  const future = hourly.slice(3, 9).map((h) => h.pm25);
  const avg = (arr: number[]): number => arr.reduce((s, v) => s + v, 0) / (arr.length || 1);
  const recentAvg = avg(recent);
  if (recentAvg <= 0) return 'steady';
  const diff = (avg(future) - recentAvg) / recentAvg;
  if (diff > TREND_CHANGE_RATIO) return 'worsening';
  if (diff < -TREND_CHANGE_RATIO) return 'improving';
  return 'steady';
}
