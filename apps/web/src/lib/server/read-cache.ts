/**
 * Edge cache for hot, slightly stale reads.
 *
 * Prefer a bound KV namespace (`NEWS_CACHE`) so every colo shares one miss.
 * Fall back to the Cache API, which is local to the colo that filled it.
 * Both are optional: Node tests and local `next dev` just run the loader.
 */

const CACHE_URL_PREFIX = "https://news-cache.internal/";

type KvBinding = {
  get(key: string, type: "json"): Promise<unknown>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
};

type CacheEnvelope<T> = { value: T };

function cachingEnabled(): boolean {
  return process.env.NODE_ENV !== "test";
}

async function kvBinding(): Promise<KvBinding | null> {
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const env = (getCloudflareContext() as { env?: { NEWS_CACHE?: KvBinding } } | undefined)?.env;
    const kv = env?.NEWS_CACHE;
    if (kv && typeof kv.get === "function" && typeof kv.put === "function") return kv;
  } catch {
    // Outside a Worker request the binding is unavailable.
  }
  return null;
}

function cacheApi(): Cache | null {
  try {
    const storage = caches as CacheStorage & { default?: Cache };
    return storage?.default ?? null;
  } catch {
    return null;
  }
}

/**
 * Floor a lookback instant onto a stable bucket.
 *
 * Hyperdrive caches a read only when the SQL text and parameters match.
 * `Date.now()` in a `WHERE published_at >= $1` clause never matches the
 * previous request. Bucketing the bound makes those reads cacheable without
 * calling `now()` inside SQL (STABLE functions are not cacheable).
 */
export function cacheableSince(ageMs: number, bucketMs: number, now = Date.now()): Date {
  const width = Math.max(1, Math.trunc(bucketMs));
  const raw = now - Math.max(0, ageMs);
  return new Date(Math.floor(raw / width) * width);
}

async function readEnvelope<T>(key: string): Promise<CacheEnvelope<T> | undefined> {
  if (!cachingEnabled()) return undefined;
  const kv = await kvBinding();
  if (kv) {
    try {
      const stored = await kv.get(key, "json");
      if (isEnvelope<T>(stored)) return stored;
    } catch {
      // A KV miss or a bad payload falls through to the loader.
    }
  }
  const cache = cacheApi();
  if (!cache) return undefined;
  try {
    const hit = await cache.match(new Request(`${CACHE_URL_PREFIX}${encodeURIComponent(key)}`));
    if (!hit) return undefined;
    const stored = await hit.json();
    if (isEnvelope<T>(stored)) return stored;
  } catch {
    return undefined;
  }
  return undefined;
}

async function writeEnvelope<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
  if (!cachingEnabled()) return;
  const ttl = Math.max(60, Math.trunc(ttlSeconds));
  const envelope: CacheEnvelope<T> = { value };
  const kv = await kvBinding();
  if (kv) {
    try {
      await kv.put(key, JSON.stringify(envelope), { expirationTtl: ttl });
      return;
    } catch {
      // Fall through to the Cache API when KV rejects the write.
    }
  }
  const cache = cacheApi();
  if (!cache) return;
  try {
    await cache.put(
      new Request(`${CACHE_URL_PREFIX}${encodeURIComponent(key)}`),
      new Response(JSON.stringify(envelope), {
        headers: {
          "Cache-Control": `public, max-age=${ttl}`,
          "Content-Type": "application/json",
        },
      }),
    );
  } catch {
    // Caching is an optimization. The caller already has the fresh value.
  }
}

function isEnvelope<T>(value: unknown): value is CacheEnvelope<T> {
  return typeof value === "object" && value !== null && "value" in value;
}

/** Return a cached JSON value, or load it and store the result. */
export async function readThroughJson<T>(
  key: string,
  ttlSeconds: number,
  load: () => Promise<T>,
): Promise<T> {
  const cached = await readEnvelope<T>(key);
  if (cached) return cached.value;
  const value = await load();
  await writeEnvelope(key, value, ttlSeconds);
  return value;
}
