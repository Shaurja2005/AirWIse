import { MS_PER_SECOND, NEGATIVE_CACHE_TTL_MS } from '../../shared/constants.js';

export interface Clock {
  now(): Date;
}

interface Entry<V> {
  value: V;
  expiresAt: number;
  lastUsed: number;
}

/**
 * In-memory LRU + TTL cache with in-flight coalescing.
 * Evicts the least-recently-used entry when at capacity.
 * Negative TTL is 30 s regardless of the configured TTL.
 * @template V - Cached value type.
 */
export class MemoryCache<V> {
  private readonly entries = new Map<string, Entry<V>>();
  private readonly inFlight = new Map<string, Promise<V>>();
  private readonly max: number;
  private readonly ttlMs: number;
  private readonly clock: Clock;

  constructor(opts: { max: number; ttlMs: number; clock: Clock }) {
    this.max = opts.max;
    this.ttlMs = opts.ttlMs;
    this.clock = opts.clock;
  }

  /**
   * Returns the cached value or runs the loader, sharing one in-flight promise per key.
   * @param key - Cache key.
   * @param loader - Async factory called on a cache miss.
   */
  async getOrLoad(key: string, loader: () => Promise<V>): Promise<V> {
    const cached = this.get(key);
    if (cached !== undefined) return cached;

    const inflight = this.inFlight.get(key);
    if (inflight) return inflight;

    const promise = loader().then(
      (value) => {
        this.set(key, value);
        this.inFlight.delete(key);
        return value;
      },
      (err: unknown) => {
        this.inFlight.delete(key);
        throw err;
      },
    );

    this.inFlight.set(key, promise);
    return promise;
  }

  /**
   * Returns the cached value if present and not expired; undefined otherwise.
   * @param key - Cache key.
   */
  get(key: string): V | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    const now = this.clock.now().getTime();
    if (now >= entry.expiresAt) {
      this.entries.delete(key);
      return undefined;
    }
    entry.lastUsed = now;
    return entry.value;
  }

  /**
   * Stores a value with TTL, evicting the LRU entry if at capacity.
   * @param key - Cache key.
   * @param value - Value to cache.
   */
  set(key: string, value: V): void {
    const now = this.clock.now().getTime();
    if (this.entries.size >= this.max && !this.entries.has(key)) {
      this.evictLru();
    }
    this.entries.set(key, {
      value,
      expiresAt: now + this.ttlMs,
      lastUsed: now,
    });
  }

  /**
   * Caches a negative result (error placeholder) for a short TTL to prevent hammering.
   * @param key - Cache key.
   * @param sentinel - Sentinel value that callers can distinguish from a real result.
   */
  setNegative(key: string, sentinel: V): void {
    const now = this.clock.now().getTime();
    if (this.entries.size >= this.max && !this.entries.has(key)) {
      this.evictLru();
    }
    this.entries.set(key, {
      value: sentinel,
      expiresAt: now + NEGATIVE_CACHE_TTL_MS,
      lastUsed: now,
    });
  }

  /** Number of live (non-expired) entries. */
  size(): number {
    const now = this.clock.now().getTime();
    let count = 0;
    for (const entry of this.entries.values()) {
      if (now < entry.expiresAt) count++;
    }
    return count;
  }

  /** Removes all entries and in-flight promises. */
  clear(): void {
    this.entries.clear();
    this.inFlight.clear();
  }

  private evictLru(): void {
    let lruKey: string | undefined;
    let lruTime = Infinity;
    for (const [key, entry] of this.entries) {
      if (entry.lastUsed < lruTime) {
        lruTime = entry.lastUsed;
        lruKey = key;
      }
    }
    if (lruKey) this.entries.delete(lruKey);
  }
}

/** Converts seconds to milliseconds. @param s - Seconds. */
export function secondsToMs(s: number): number {
  return s * MS_PER_SECOND;
}
