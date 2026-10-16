import { describe, expect, it } from "vitest";
import { createDefaultFetcher, type HttpFetch } from "./index";

describe("createDefaultFetcher", () => {
  it("returns 304 metadata and sends persisted validators", async () => {
    let receivedHeaders: Headers | undefined;
    const impl: HttpFetch = async (_url, init) => {
      receivedHeaders = new Headers(init?.headers);
      return new Response(null, {
        status: 304,
        headers: { etag: '"feed-v2"', "last-modified": "Sat, 29 Aug 2026 15:00:00 GMT" },
      });
    };

    const result = await createDefaultFetcher(impl).fetchFeed!("https://example.test/feed.xml", {
      etag: '"feed-v1"',
      lastModified: "Sat, 29 Aug 2026 14:00:00 GMT",
    });

    expect(result).toEqual({
      status: 304,
      body: null,
      etag: '"feed-v2"',
      lastModified: "Sat, 29 Aug 2026 15:00:00 GMT",
    });
    expect(receivedHeaders?.get("if-none-match")).toBe('"feed-v1"');
    expect(receivedHeaders?.get("if-modified-since")).toBe("Sat, 29 Aug 2026 14:00:00 GMT");
  });

  it("allows source-specific negotiation headers", async () => {
    let receivedHeaders: Headers | undefined;
    const impl: HttpFetch = async (_url, init) => {
      receivedHeaders = new Headers(init?.headers);
      return new Response("feed", { status: 200 });
    };

    await createDefaultFetcher(impl).fetchFeed!(
      "https://example.test/strict-feed.xml",
      undefined,
      { accept: "*/*", userAgent: "curl/8.0 news-bot/0.1 (+ingest)" },
    );

    expect(receivedHeaders?.get("accept")).toBe("*/*");
    expect(receivedHeaders?.get("user-agent")).toBe("curl/8.0 news-bot/0.1 (+ingest)");
  });

  it("uses three attempts by default for transient HTTP failures", async () => {
    let calls = 0;
    const impl: HttpFetch = async () => {
      calls += 1;
      return calls < 3 ? new Response("busy", { status: 503 }) : new Response("feed", { status: 200 });
    };

    await expect(
      createDefaultFetcher(impl, { timeoutMs: 100 }).fetchText("https://example.test/feed.xml"),
    ).resolves.toBe("feed");
    expect(calls).toBe(3);
  });

  it("retries when a successful response body cannot be read", async () => {
    let calls = 0;
    const impl: HttpFetch = async () => {
      calls += 1;
      if (calls === 1) {
        const body = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.error(new Error("body failed"));
          },
        });
        return new Response(body, { status: 200 });
      }
      return new Response("feed", { status: 200 });
    };

    await expect(
      createDefaultFetcher(impl, { timeoutMs: 100, maxAttempts: 2 }).fetchText("https://example.test/feed.xml"),
    ).resolves.toBe("feed");
    expect(calls).toBe(2);
  });

  it("honors Retry-After on rate-limited feeds", async () => {
    let calls = 0;
    const impl: HttpFetch = async () => {
      calls += 1;
      return calls === 1
        ? new Response("slow down", { status: 429, headers: { "retry-after": "0" } })
        : new Response("feed", { status: 200 });
    };

    await expect(
      createDefaultFetcher(impl, { timeoutMs: 100, maxAttempts: 2 }).fetchText("https://example.test/feed.xml"),
    ).resolves.toBe("feed");
    expect(calls).toBe(2);
  });

  it("limits article HTML fetches to two attempts", async () => {
    let calls = 0;
    const impl: HttpFetch = async () => {
      calls += 1;
      return new Response("blocked", { status: 503 });
    };

    await expect(
      createDefaultFetcher(impl, { htmlTimeoutMs: 50 }).fetchHtml("https://www.bloomberg.com/news/articles/story"),
    ).rejects.toThrow("fetch 503");
    expect(calls).toBe(2);
  });

  it("aborts an article HTML fetch at the configured timeout", async () => {
    let aborted = false;
    const impl: HttpFetch = async (_url, init) => {
      await new Promise<Response>((_resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("hung")), 1_000);
        init?.signal?.addEventListener("abort", () => {
          aborted = true;
          clearTimeout(timer);
          const error = new Error("aborted");
          error.name = "AbortError";
          reject(error);
        });
      });
      return new Response("late");
    };

    await expect(
      createDefaultFetcher(impl, { htmlTimeoutMs: 30, htmlMaxAttempts: 1 }).fetchHtml("https://example.test/slow"),
    ).rejects.toThrow(/aborted/);
    expect(aborted).toBe(true);
  });

  it("does not retry permanent HTTP failures", async () => {
    let calls = 0;
    const impl: HttpFetch = async () => {
      calls += 1;
      return new Response("missing", { status: 404 });
    };

    await expect(
      createDefaultFetcher(impl, { timeoutMs: 100, maxAttempts: 2 }).fetchText("https://example.test/feed.xml"),
    ).rejects.toThrow("fetch 404");
    expect(calls).toBe(1);
  });
});
