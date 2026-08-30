# @news/ingestion — Signal Ledger ingest pipeline

> Ingest pipeline: fetch → parse → dedupe → snapshot → embed.

This package powers the Ingest stage of the architecture (see
[`docs/architecture.md`](../../docs/architecture.md)). The web app's
`scheduled()` cron handler calls `runIngestForAllTopics()` every 10 minutes.

## Public surface

| Module | What it does |
|---|---|
| `index.ts` | `runIngestForAllTopics({ db, fetcher, snapshotStore, embedder })` — top-level entry point used by the cron handler. It records feed validators, fetch outcomes, scrape fallbacks, snapshots, and embeddings. Topic queries may use `rssFeeds` for ordinary feeds or `rssSources` for per-source keyword filtering, timeout, and retry settings. |
| `rss.ts` | Parse RSS 2.0 / Atom feeds into a normalized `RssItem[]`. |
| `html.ts` | Extract publisher article text, strip HTML, and produce a deterministic excerpt. |
| `dedupe.ts` | Canonicalize URLs and detect near-duplicate titles via Jaccard over word trigrams. |
| `embeddings.ts` | `Embedder` interface + an OpenAI `text-embedding-3-small` implementation. |
| `snapshot.ts` | `SnapshotStore` interface + an R2-backed implementation. |

All I/O dependencies (`db`, `fetcher`, `snapshotStore`, `embedder`) are passed
in, so unit tests inject fakes and never touch the network.
