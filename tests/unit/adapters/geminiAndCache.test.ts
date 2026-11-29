import { describe, it, expect, vi } from 'vitest';
import {
  GeminiClient,
  NullLlmClient,
  createLlmClient,
} from '../../../src/server/adapters/gemini.js';
import { MemoryCache, secondsToMs } from '../../../src/server/adapters/memoryCache.js';
import { LlmError, LlmUnavailable } from '../../../src/shared/errors.js';

describe('GeminiClient & NullLlmClient', () => {
  it('createLlmClient returns NullLlmClient when apiKey is empty', () => {
    expect(
      createLlmClient({ apiKey: '', model: 'gemini-3.8-flash', timeoutMs: 1000 }),
    ).toBeInstanceOf(NullLlmClient);
    expect(
      createLlmClient({ apiKey: 'test-key', model: 'gemini-3.8-flash', timeoutMs: 1000 }),
    ).toBeInstanceOf(GeminiClient);
  });

  it('NullLlmClient throws LlmUnavailable on both methods', async () => {
    const client = new NullLlmClient();
    const signal = new AbortController().signal;
    await expect(
      client.generateJson({ system: 's', user: 'u', maxOutputTokens: 100, signal }),
    ).rejects.toBeInstanceOf(LlmUnavailable);
    await expect(
      client.generateText({ system: 's', user: 'u', maxOutputTokens: 100, signal }),
    ).rejects.toBeInstanceOf(LlmUnavailable);
  });

  it('parses valid JSON and plain text from generateFn', async () => {
    const client = new GeminiClient({
      apiKey: 'k',
      model: 'm',
      timeoutMs: 1000,
      retryDelayMs: 0,
      generateFn: async () => ({ text: JSON.stringify({ ok: true }) }),
    });
    const signal = new AbortController().signal;
    expect(
      await client.generateJson({
        system: 's',
        user: 'u',
        schema: { type: 'object' },
        maxOutputTokens: 100,
        signal,
      }),
    ).toEqual({ ok: true });
    expect(
      await client.generateText({ system: 's', user: 'u', maxOutputTokens: 100, signal }),
    ).toBe('{"ok":true}');
  });

  it('retries once on 429 error and throws LlmError on persistent failure or empty text', async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(Object.assign(new Error('rate'), { status: 429 }))
      .mockResolvedValueOnce({ text: 'ok' });
    const client = new GeminiClient({
      apiKey: 'k',
      model: 'm',
      timeoutMs: 1000,
      retryDelayMs: 0,
      generateFn: fn,
    });
    expect(
      await client.generateText({
        system: 's',
        user: 'u',
        maxOutputTokens: 50,
        signal: new AbortController().signal,
      }),
    ).toBe('ok');
    expect(fn).toHaveBeenCalledTimes(2);

    const emptyClient = new GeminiClient({
      apiKey: 'k',
      model: 'm',
      timeoutMs: 1000,
      retryDelayMs: 0,
      generateFn: async () => ({ text: '' }),
    });
    await expect(
      emptyClient.generateJson({
        system: 's',
        user: 'u',
        maxOutputTokens: 50,
        signal: new AbortController().signal,
      }),
    ).rejects.toBeInstanceOf(LlmError);
  });
});

describe('MemoryCache', () => {
  it('expires entries after TTL using injected clock and evicts LRU at capacity', () => {
    let nowMs = 1000;
    const clock = { now: () => new Date(nowMs) };
    const cache = new MemoryCache<string>({ max: 2, ttlMs: secondsToMs(10), clock });

    cache.set('a', '1');
    nowMs += 100;
    cache.set('b', '2');
    nowMs += 100;
    expect(cache.get('a')).toBe('1'); // 'a' is now MRU (1200); 'b' is LRU (1100)
    nowMs += 100;
    cache.set('c', '3'); // evicts 'b'
    expect(cache.get('b')).toBeUndefined();
    expect(cache.get('a')).toBe('1');
    expect(cache.size()).toBe(2);

    nowMs += 10_000;
    expect(cache.get('a')).toBeUndefined();
  });

  it('coalesces N concurrent getOrLoad calls into 1 loader invocation', async () => {
    const clock = { now: () => new Date(1000) };
    const cache = new MemoryCache<number>({ max: 10, ttlMs: 60_000, clock });
    const loader = vi.fn().mockImplementation(async () => {
      await new Promise((r) => setTimeout(r, 10));
      return 42;
    });
    const results = await Promise.all(
      Array.from({ length: 5 }, () => cache.getOrLoad('k', loader)),
    );
    expect(results).toEqual([42, 42, 42, 42, 42]);
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('caches negative sentinel for 30s and supports clear()', () => {
    let nowMs = 0;
    const cache = new MemoryCache<string>({
      max: 5,
      ttlMs: 600_000,
      clock: { now: () => new Date(nowMs) },
    });
    cache.setNegative('neg', 'MISS');
    expect(cache.get('neg')).toBe('MISS');
    nowMs += 31_000;
    expect(cache.get('neg')).toBeUndefined();
    cache.set('x', '1');
    cache.clear();
    expect(cache.size()).toBe(0);
  });
});
