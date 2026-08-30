/**
 * Wires `@news/ingestion` to the Cloudflare Worker environment. Called by
 * the cron handler in `src/app/api/cron/ingest/route.ts` and the
 * `scheduled()` export from OpenNext's worker entry.
 */
import {
  createDatabaseAdapter,
  createDefaultFetcher,
  runIngestForAllTopics,
  type IngestResult,
} from "@news/ingestion";
import { createOpenAIEmbedder } from "@news/ingestion/embeddings";
import { createR2SnapshotStore } from "@news/ingestion/snapshot";

export type WorkerBindings = {
  DATABASE_URL?: string;
  OPENAI_API_KEY?: string;
  NEWS_API_KEY?: string;
  CRON_SECRET?: string;
  SNAPSHOT_BUCKET?: R2Bucket;
  ALLOW_IN_MEMORY_SNAPSHOT?: boolean;
  ALLOW_STUB_EMBEDDER?: boolean;
};

function configurationError(code: string, message: string): Error & { code: string } {
  return Object.assign(new Error(message), { code });
}

export async function runIngest(
  bindings: WorkerBindings,
  topicSlug?: string,
): Promise<IngestResult[]> {
  const url = bindings.DATABASE_URL ?? process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set");
  }

  // We re-use `createDb` from @news/db to construct a Drizzle handle and
  // then wrap it in the narrow IngestDatabase interface the pipeline uses.
  const { createDb } = await import("@news/db");
  const db = createDb(url);
  const ingestDb = createDatabaseAdapter(db);

  const fetcher = createDefaultFetcher();

  const apiKey = (bindings.OPENAI_API_KEY ?? process.env.OPENAI_API_KEY ?? "").trim();
  // Source collection must remain useful during an embedding-provider outage
  // or before the optional enrichment key is provisioned. The ingest result
  // records the skipped enrichment as partial, and a later run can repair it.
  const skipEmbeddings = !apiKey && !bindings.ALLOW_STUB_EMBEDDER;
  const embedder = apiKey
    ? createOpenAIEmbedder({ apiKey })
    : bindings.ALLOW_STUB_EMBEDDER
      ? (await import("@news/ingestion/embeddings")).createStubEmbedder()
      : {
          async embed() {
            throw new Error("OPENAI_API_KEY is not configured");
          },
          async embedBatch() {
            throw new Error("OPENAI_API_KEY is not configured");
          },
        };

  let snapshotStore: ReturnType<typeof createR2SnapshotStore> | undefined;
  if (bindings.SNAPSHOT_BUCKET) {
    snapshotStore = createR2SnapshotStore(bindings.SNAPSHOT_BUCKET);
  } else if (bindings.ALLOW_IN_MEMORY_SNAPSHOT) {
    snapshotStore = (await import("@news/ingestion/snapshot")).InMemorySnapshotStore
      ? new (await import("@news/ingestion/snapshot")).InMemorySnapshotStore()
      : undefined;
  }
  if (!snapshotStore) {
    throw configurationError("SNAPSHOT_BUCKET_MISSING", "SNAPSHOT_BUCKET is not configured");
  }

  const selectedTopics = topicSlug
    ? (await ingestDb.listActiveTopics()).filter((topic) => topic.slug === topicSlug)
    : null;
  if (topicSlug && selectedTopics?.length === 0) {
    const error = new Error(`Unknown active topic: ${topicSlug}`);
    (error as Error & { code?: string }).code = "TOPIC_NOT_FOUND";
    throw error;
  }

  const pipelineDb = selectedTopics
    ? { ...ingestDb, listActiveTopics: async () => selectedTopics }
    : ingestDb;
  const result = await runIngestForAllTopics({
    db: pipelineDb,
    fetcher,
    embedder,
    snapshotStore,
    skipEmbeddings,
    newsApiKey: bindings.NEWS_API_KEY ?? process.env.NEWS_API_KEY,
  });
  return result;
}
