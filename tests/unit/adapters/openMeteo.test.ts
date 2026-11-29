import { describe, it, expect, vi, afterEach } from 'vitest';
import { OpenMeteoProvider } from '../../../src/server/adapters/openMeteo.js';
import { UpstreamError } from '../../../src/shared/errors.js';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
  vi.restoreAllMocks();
});

describe('OpenMeteoProvider', () => {
  it('geocodes query against allow-listed geocoding-api.open-meteo.com host', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          results: [
            {
              id: 1,
              name: 'Delhi',
              admin1: 'Delhi',
              country: 'India',
              country_code: 'IN',
              latitude: 28.61,
              longitude: 77.23,
              timezone: 'Asia/Kolkata',
            },
          ],
        }),
        { status: 200 },
      ),
    );
    globalThis.fetch = fetchSpy as typeof fetch;

    const provider = new OpenMeteoProvider({ timeoutMs: 2000 });
    const res = await provider.geocode('Delhi', new AbortController().signal);
    expect(res).toHaveLength(1);
    expect(res[0]?.countryCode).toBe('IN');
    const calledUrl = String(fetchSpy.mock.calls[0]?.[0]);
    expect(calledUrl.startsWith('https://geocoding-api.open-meteo.com/v1/search')).toBe(true);
  });

  it('fetches air quality snapshot from air-quality-api.open-meteo.com', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          latitude: 28.6,
          longitude: 77.2,
          timezone: 'Asia/Kolkata',
          current: { pm2_5: 110, pm10: 180, us_aqi: 185 },
          hourly: { time: ['2026-11-30T00:00'], pm2_5: [110, null], pm10: [180, 170] },
        }),
        { status: 200 },
      ),
    );
    globalThis.fetch = fetchSpy as typeof fetch;

    const provider = new OpenMeteoProvider({ timeoutMs: 2000 });
    const snap = await provider.fetchSnapshot(28.6, 77.2, new AbortController().signal);
    expect(snap.current.pm25).toBe(110);
    expect(snap.hourly).toHaveLength(1);
    const calledUrl = String(fetchSpy.mock.calls[0]?.[0]);
    expect(calledUrl.startsWith('https://air-quality-api.open-meteo.com/v1/air-quality')).toBe(
      true,
    );
  });

  it('retries once on HTTP 500 and succeeds if retry returns 200', async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValueOnce(new Response('err', { status: 500 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ results: [] }), { status: 200 }));
    globalThis.fetch = fetchSpy as typeof fetch;

    const provider = new OpenMeteoProvider({ timeoutMs: 2000 });
    const res = await provider.geocode('Nowhere', new AbortController().signal);
    expect(res).toEqual([]);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('throws UpstreamError on persistent HTTP 404 or non-JSON', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(new Response('not json', { status: 200 })) as typeof fetch;
    const provider = new OpenMeteoProvider({ timeoutMs: 2000 });
    await expect(provider.geocode('Delhi', new AbortController().signal)).rejects.toBeInstanceOf(
      UpstreamError,
    );

    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(new Response('bad', { status: 404 })) as typeof fetch;
    await expect(provider.geocode('Delhi', new AbortController().signal)).rejects.toBeInstanceOf(
      UpstreamError,
    );
  });

  it('throws UpstreamError when response exceeds 1 MB or fails zod shape', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(new Response('x'.repeat(1_000_005), { status: 200 })) as typeof fetch;
    const provider = new OpenMeteoProvider({ timeoutMs: 2000 });
    await expect(provider.geocode('Delhi', new AbortController().signal)).rejects.toBeInstanceOf(
      UpstreamError,
    );

    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ wrong: true }), { status: 200 }),
      ) as typeof fetch;
    await expect(
      provider.fetchSnapshot(28.6, 77.2, new AbortController().signal),
    ).rejects.toBeInstanceOf(UpstreamError);
  });
});
