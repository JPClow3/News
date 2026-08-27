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
};

export function createOpenAIEmbedder(opts: OpenAIEmbedderOptions): Embedder {
  const { apiKey, baseUrl = "https://api.openai.com/v1", model = EMBEDDING_MODEL, fetchImpl = fetch } = opts;
  if (!apiKey) throw new Error("OpenAIEmbedder: apiKey is required");

  async function call(texts: string[]): Promise<number[][]> {
    const res = await fetchImpl(`${baseUrl}/embeddings`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ model, input: texts }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`OpenAI embeddings ${res.status}: ${body.slice(0, 200)}`);
    }
    const json = (await res.json()) as { data: Array<{ embedding: number[] }> };
    return json.data.map((d) => d.embedding);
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
