/** Test fixtures: air quality snapshots. */
import type { AirSnapshot } from '../../src/shared/types.js';

const BASE_HOURLY = Array.from({ length: 48 }, (_, i) => ({
  time: new Date(Date.UTC(2024, 0, 15, i)).toISOString(),
  pm25: 60 + (i % 7) * 10,
  pm10: 100 + (i % 7) * 15,
}));

/** Delhi at moderate pollution levels (PM2.5=85). */
export const DELHI_MODERATE: AirSnapshot = {
  location: {
    label: 'Delhi, India',
    lat: 28.6,
    lon: 77.2,
    countryCode: 'IN',
    timezone: 'Asia/Kolkata',
  },
  fetchedAt: new Date('2024-01-15T06:00:00.000Z').toISOString(),
  current: { pm25: 85, pm10: 120, usAqi: 170 },
  hourly: BASE_HOURLY,
  source: 'open-meteo',
};

/** Delhi at severe pollution levels (PM2.5=320). */
export const DELHI_SEVERE: AirSnapshot = {
  location: {
    label: 'Delhi, India',
    lat: 28.6,
    lon: 77.2,
    countryCode: 'IN',
    timezone: 'Asia/Kolkata',
  },
  fetchedAt: new Date('2024-01-15T06:00:00.000Z').toISOString(),
  current: { pm25: 320, pm10: 400, usAqi: 400 },
  hourly: Array.from({ length: 48 }, (_, i) => ({
    time: new Date(Date.UTC(2024, 0, 15, i)).toISOString(),
    pm25: 280 + (i % 5) * 20,
    pm10: 380 + (i % 5) * 25,
  })),
  source: 'open-meteo',
};

/** Manual PM2.5 entry with no hourly data. */
export const MANUAL_READING_SNAPSHOT: AirSnapshot = {
  location: {
    label: 'Manual entry',
    lat: 28.6,
    lon: 77.2,
    countryCode: 'IN',
    timezone: 'Asia/Kolkata',
  },
  fetchedAt: new Date().toISOString(),
  current: { pm25: 200, usAqi: 251 },
  hourly: [],
  source: 'manual',
};
