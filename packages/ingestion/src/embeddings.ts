/**
 * Embedder interface and an OpenAI text-embedding-3-small implementation.
 *
 * The default model produces 1536-dim vectors, matching the column type
 * declared in `@news/db` schema. Switching to a different model is a
 * migration: change EMBEDDING_DIMENSIONS in `@news/db`, redeploy, and
 * re-embed.
 */

export const EMBEDDING_MODEL = "text-embedding-3-small";
export const EMBEDDING_DIMENSIONS = 1536;

export type Embedder = {
  embed(text: string): Promise<number[]>;
  embedBatch(texts: string[]): Promise<number[][]>;
};

export type OpenAIEmbedderOptions = {
  apiKey: string;
  baseUrl?: string;
  model?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  maxAttempts?: number;
};

function retryableStatus(status: number): boolean {
  return status === 408 || status === 425 || status === 429 || status >= 500;
}

function retryDelayMs(attempt: number, response?: Response): number {
  const retryAfter = response?.headers.get("retry-after")?.trim();
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds)) return Math.min(10_000, Math.max(0, Math.round(seconds * 1_000)));
    const timestamp = Date.parse(retryAfter);
    if (Number.isFinite(timestamp)) return Math.min(10_000, Math.max(0, timestamp - Date.now()));
  }
  return Math.min(5_000, 250 * 2 ** Math.max(0, attempt - 1));
}

function pause(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function createOpenAIEmbedder(opts: OpenAIEmbedderOptions): Embedder {
  const {
    apiKey,
    baseUrl = "https://api.openai.com/v1",
    model = EMBEDDING_MODEL,
    fetchImpl = fetch,
    timeoutMs = 30_000,
    // Keep enrichment as resilient as collection and downstream digestion;
    // the retry count remains bounded to avoid runaway Worker latency.
    maxAttempts: requestedMaxAttempts = 3,
  } = opts;
  if (!apiKey) throw new Error("OpenAIEmbedder: apiKey is required");
  const maxAttempts = Math.max(1, Math.floor(requestedMaxAttempts));

  async function call(texts: string[]): Promise<number[][]> {
    let lastError: unknown;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), timeoutMs);
      let response: Response | undefined;
      try {
        response = await fetchImpl(`${baseUrl}/embeddings`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({ model, input: texts }),
          signal: controller.signal,
        });
        if (response.ok) {
          const json = (await response.json()) as { data?: unknown };
          if (!Array.isArray(json.data) || json.data.length !== texts.length) {
            throw new Error(`OpenAI embeddings returned ${Array.isArray(json.data) ? json.data.length : 0} vectors for ${texts.length} inputs`);
          }
          const vectors = json.data.map((entry) => {
            if (!entry || typeof entry !== "object" || !Array.isArray((entry as { embedding?: unknown }).embedding)) {
              throw new Error("OpenAI embeddings returned an invalid vector");
            }
            const vector = (entry as { embedding: unknown[] }).embedding;
            if (vector.length === 0 || vector.some((component) => typeof component !== "number" || !Number.isFinite(component))) {
              throw new Error("OpenAI embeddings returned an invalid vector");
            }
            return vector as number[];
          });
          return vectors;
        }

        const body = await response.text().catch(() => "");
        lastError = new Error(`OpenAI embeddings ${response.status}: ${body.slice(0, 200)}`);
        if (!retryableStatus(response.status) || attempt >= maxAttempts) throw lastError;
        await pause(retryDelayMs(attempt, response));
      } catch (error) {
        lastError = error;
        if (attempt >= maxAttempts) throw error;
        // Invalid successful payloads are not transient; do not multiply
        // malformed provider responses. HTTP/network/timeout failures retry.
        if (response?.ok) throw error;
        if (response && !retryableStatus(response.status)) throw error;
        await pause(retryDelayMs(attempt, response));
      } finally {
        clearTimeout(timeout);
      }
    }
    throw lastError instanceof Error ? lastError : new Error("OpenAI embeddings request failed");
  }

  return {
    async embed(text) {
      const [vec] = await call([text]);
      if (!vec) throw new Error("OpenAIEmbedder: empty response");
      return vec;
    },
    async embedBatch(texts) {
      if (texts.length === 0) return [];
      return call(texts);
    },
  };
}

/** Deterministic in-memory embedder for unit tests. NOT for production. */
export function createStubEmbedder(dimensions = EMBEDDING_DIMENSIONS): Embedder {
  return {
    async embed(text) {
      return hashVector(text, dimensions);
    },
    async embedBatch(texts) {
      return texts.map((t) => hashVector(t, dimensions));
    },
  };
}

function hashVector(seed: string, dimensions: number): number[] {
  const out: number[] = new Array(dimensions);
  let state = 2166136261 >>> 0;
  for (let i = 0; i < dimensions; i++) {
    // Mix the seed into the state using FNV-1a style hashing.
    for (let j = 0; j < seed.length; j++) {
      state ^= seed.charCodeAt(j);
      state = Math.imul(state, 16777619) >>> 0;
    }
    state = Math.imul(state ^ (i + 1), 2246822507) >>> 0;
    // Map to [-1, 1).
    out[i] = (state / 0xffffffff) * 2 - 1;
  }
  return out;
}
