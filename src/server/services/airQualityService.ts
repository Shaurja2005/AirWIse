/** Air quality service — caches provider calls and enriches snapshots. */

import { standardForCountry, summarise } from '../domain/aqi.js';
import type { MemoryCache } from '../adapters/memoryCache.js';
import type { AirQualityProvider } from '../adapters/openMeteo.js';
import type { Clock } from '../adapters/systemClock.js';
import type { AirResponse, AirSnapshot, AqiStandard } from '../../shared/types.js';
import { COORD_CACHE_DECIMALS } from '../../shared/constants.js';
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
    private readonly clock?: Clock,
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
   * @param countryCode - Optional ISO country code for default AQI standard.
   * @param overrideStandard - Optional explicit AQI standard override.
   * @param now - Optional current instant for trend window alignment.
   */
  static toAirResponse(
    snapshot: AirSnapshot,
    countryCode?: string,
    overrideStandard?: AqiStandard,
    now?: Date,
  ): AirResponse {
    const standard =
      overrideStandard ?? standardForCountry(countryCode ?? snapshot.location.countryCode);
    const summary = summarise(snapshot, standard, now);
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

  /** Returns `toAirResponse` using the injected service clock. */
  enrich(snapshot: AirSnapshot, countryCode?: string, overrideStandard?: AqiStandard): AirResponse {
    return AirQualityService.toAirResponse(
      snapshot,
      countryCode,
      overrideStandard,
      this.clock?.now(),
    );
  }
}
