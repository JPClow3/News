# @news/ingestion

> Ingest pipeline: fetch → parse → dedupe → snapshot → embed.

This package powers the Ingest stage of the architecture (see
[`docs/architecture.md`](../../docs/architecture.md)). The web app's
`scheduled()` cron handler calls `runIngestForAllTopics()` every 10 minutes.

## Public surface

| Module | What it does |
|---|---|
| `index.ts` | `runIngestForAllTopics({ db, fetcher, snapshotStore, embedder, httpFetch })` — top-level entry point used by the cron handler. |
| `rss.ts` | Parse RSS 2.0 / Atom feeds into a normalized `RssItem[]`. |
| `html.ts` | Strip HTML to clean plaintext and a deterministic excerpt. |
| `dedupe.ts` | Canonicalize URLs and detect near-duplicate titles via Jaccard over word trigrams. |
| `embeddings.ts` | `Embedder` interface + an OpenAI `text-embedding-3-small` implementation. |
| `snapshot.ts` | `SnapshotStore` interface + an R2-backed implementation. |

All I/O dependencies (`db`, `fetcher`, `snapshotStore`, `embedder`) are passed
in, so unit tests inject fakes and never touch the network.
