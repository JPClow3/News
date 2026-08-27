/**
 * Wires `@news/ingestion` to the Cloudflare Worker environment. Called by
 * the cron handler in `src/app/api/cron/ingest/route.ts` and the
 * `scheduled()` export from OpenNext's worker entry.
 */
import "server-only";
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
  SNAPSHOT_BUCKET?: R2Bucket;
  LLM_API_KEY?: string;
};

export async function runIngest(
  bindings: WorkerBindings,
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

  const apiKey = bindings.OPENAI_API_KEY ?? process.env.OPENAI_API_KEY ?? "";
  const embedder = apiKey
    ? createOpenAIEmbedder({ apiKey })
    // Fall back to a stub when no key is configured — useful for local dev
    // and smoke tests. The pipeline still runs end-to-end; the resulting
    // embeddings just aren't useful for clustering.
    : (await import("@news/ingestion/embeddings")).createStubEmbedder();

  let snapshotStore: ReturnType<typeof createR2SnapshotStore> | undefined;
  if (bindings.SNAPSHOT_BUCKET) {
    snapshotStore = createR2SnapshotStore(bindings.SNAPSHOT_BUCKET);
  } else {
    snapshotStore = (await import("@news/ingestion/snapshot")).InMemorySnapshotStore
      ? new (await import("@news/ingestion/snapshot")).InMemorySnapshotStore()
      : undefined;
  }
  if (!snapshotStore) {
    throw new Error("Failed to construct snapshot store");
  }

  const result = await runIngestForAllTopics({
    db: ingestDb,
    fetcher,
    embedder,
    snapshotStore,
  });
  return result;
}
