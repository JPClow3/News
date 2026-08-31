import { describe, expect, it } from "vitest";
import {
  EMBEDDING_DIMENSIONS,
  EMBEDDING_MODEL,
  createOpenAIEmbedder,
  createStubEmbedder,
} from "./embeddings";

describe("createStubEmbedder", () => {
  it("returns vectors of the requested dimensionality", async () => {
    const embedder = createStubEmbedder();
    const vec = await embedder.embed("hello world");
    expect(vec).toHaveLength(EMBEDDING_DIMENSIONS);
  });

  it("produces the same vector for the same input", async () => {
    const embedder = createStubEmbedder();
    const a = await embedder.embed("Russia launches overnight drone barrage on Ukraine");
    const b = await embedder.embed("Russia launches overnight drone barrage on Ukraine");
    expect(a).toEqual(b);
  });

  it("produces different vectors for different inputs", async () => {
    const embedder = createStubEmbedder();
    const a = await embedder.embed("ukraine drone strike");
    const b = await embedder.embed("mango salsa recipe");
    expect(a).not.toEqual(b);
  });

  it("batch is the same as repeated single calls", async () => {
    const embedder = createStubEmbedder();
    const [single] = await Promise.all([embedder.embed("a"), embedder.embed("b")]);
    const batch = await embedder.embedBatch(["a", "b"]);
    expect(batch).toHaveLength(2);
    expect(batch[0]).toEqual(single);
  });
});

describe("createOpenAIEmbedder", () => {
  it("throws when no api key is provided", () => {
    expect(() => createOpenAIEmbedder({ apiKey: "" })).toThrow();
  });

  it("hits the OpenAI embeddings endpoint", async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const fakeFetch: typeof fetch = async (input, init) => {
      const url = typeof input === "string" ? input : (input as URL).toString();
      calls.push({ url, init });
      return new Response(
        JSON.stringify({ data: [{ embedding: new Array(EMBEDDING_DIMENSIONS).fill(0.1) }] }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    };
    const embedder = createOpenAIEmbedder({ apiKey: "sk-test", fetchImpl: fakeFetch });
    const vec = await embedder.embed("hi");
    expect(vec).toHaveLength(EMBEDDING_DIMENSIONS);
    expect(calls[0]?.url).toContain("/embeddings");
    expect(calls[0]?.init?.headers).toMatchObject({
      authorization: "Bearer sk-test",
    });
  });

  it("uses the three-attempt default for rate limits and preserves batch cardinality", async () => {
    let calls = 0;
    const fakeFetch: typeof fetch = async (_input, init) => {
      calls += 1;
      expect(init?.signal).toBeInstanceOf(AbortSignal);
      if (calls < 3) {
        return new Response("slow down", { status: 429, headers: { "retry-after": "0" } });
      }
      const body = JSON.parse(String(init?.body)) as { input: string[] };
      return new Response(
        JSON.stringify({ data: body.input.map(() => ({ embedding: [0.1, 0.2] })) }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    };

    const embedder = createOpenAIEmbedder({
      apiKey: "sk-test",
      fetchImpl: fakeFetch,
      timeoutMs: 100,
    });
    await expect(embedder.embedBatch(["one", "two"])).resolves.toEqual([[0.1, 0.2], [0.1, 0.2]]);
    expect(calls).toBe(3);
  });
});

describe("module constants", () => {
  it("uses text-embedding-3-small at 1536 dims", () => {
    expect(EMBEDDING_MODEL).toBe("text-embedding-3-small");
    expect(EMBEDDING_DIMENSIONS).toBe(1536);
  });
});
