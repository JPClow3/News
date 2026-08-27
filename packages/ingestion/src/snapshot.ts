/**
 * Snapshot store — writes raw article HTML to durable storage so the
 * Analyze stage can re-read the original text without re-fetching.
 *
 * Production uses the Cloudflare R2 binding (`apps/web/wrangler.jsonc`
 * declares the bucket as `SNAPSHOT_BUCKET`). Tests use `InMemorySnapshotStore`.
 */

/** Minimal shape of the Cloudflare R2 bucket binding used by this package. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type R2BucketLike = any;

export type SnapshotStore = {
  put(key: string, body: Uint8Array): Promise<void>;
  get(key: string): Promise<Uint8Array | null>;
};

/**
 * Wraps the Cloudflare R2 binding so it satisfies the SnapshotStore
 * contract. Compression uses the Web Streams `CompressionStream` global,
 * which is available in both Node 18+ and the Cloudflare workerd runtime.
 */
export function createR2SnapshotStore(
  bucket: R2BucketLike,
  options: { compress?: boolean } = {},
): SnapshotStore {
  const compress = options.compress ?? true;
  return {
    async put(key, body) {
      const payload = compress ? await gzip(body) : body;
      await bucket.put(key, payload, {
        httpMetadata: {
          contentType: "text/html",
          contentEncoding: compress ? "gzip" : "identity",
        },
      });
    },
    async get(key) {
      const obj = await bucket.get(key);
      if (!obj) return null;
      const buf = new Uint8Array(await obj.arrayBuffer());
      return obj.httpMetadata?.contentEncoding === "gzip" ? await gunzip(buf) : buf;
    },
  };
}

export class InMemorySnapshotStore implements SnapshotStore {
  private readonly blobs = new Map<string, Uint8Array>();
  async put(key: string, body: Uint8Array) {
    this.blobs.set(key, body);
  }
  async get(key: string) {
    return this.blobs.get(key) ?? null;
  }
  size() {
    return this.blobs.size;
  }
}

/**
 * R2 key layout, per `docs/infrastructure.md`:
 *   {topic_id}/{yyyy-mm-dd}/{article_id}.html.gz
 */
export function snapshotKey(opts: {
  topicId: string;
  articleId: string;
  publishedAt: Date;
}): string {
  const date = opts.publishedAt.toISOString().slice(0, 10);
  return `${opts.topicId}/${date}/${opts.articleId}.html.gz`;
}

/* Compression helpers — typed loosely because the streams API surfaces
 * differently across Node and workerd. Kept in this file to avoid pulling
 * in a compression dependency. */

async function gzip(input: Uint8Array): Promise<Uint8Array> {
  const ctor = (globalThis as unknown as { CompressionStream?: new (algo: "gzip") => unknown }).CompressionStream;
  if (typeof ctor !== "function") return input;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const stream = new (Blob as any)([input]).stream().pipeThrough(new ctor("gzip") as any);
  return new Uint8Array(await new Response(stream as ReadableStream<Uint8Array>).arrayBuffer());
}

async function gunzip(input: Uint8Array): Promise<Uint8Array> {
  const ctor = (globalThis as unknown as { DecompressionStream?: new (algo: "gzip") => unknown }).DecompressionStream;
  if (typeof ctor !== "function") return input;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const stream = new (Blob as any)([input]).stream().pipeThrough(new ctor("gzip") as any);
  return new Uint8Array(await new Response(stream as ReadableStream<Uint8Array>).arrayBuffer());
}
