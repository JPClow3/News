# @news/ingestion — Signal Ledger ingest pipeline

> Ingest pipeline: fetch → parse → dedupe → snapshot → embed.

This package powers the Ingest stage of the architecture (see
[`docs/architecture.md`](../../docs/architecture.md)). The web app's
`scheduled()` cron handler calls `runIngestForAllTopics()` every 10 minutes.

## Public surface

| Module | What it does |
|---|---|
| `index.ts` | `runIngestForAllTopics({ db, fetcher, snapshotStore, embedder })` — top-level entry point used by the cron handler. It records feed validators, fetch outcomes, scrape fallbacks, snapshots, and embeddings. Topic queries may use `rssFeeds` for ordinary feeds, `rssSources` for per-source keyword filtering/fallbacks/timeouts/retries, and optional `newsApi` discovery when a key is configured. |
| `rss.ts` | Parse RSS 2.0, RSS 1.0, and Atom feeds into a normalized `RssItem[]`. |
| `feed-filter.ts` | Shared topic-relevance and freshness predicate used by ingest and source audits. |
| `html.ts` | Extract publisher article text, strip HTML, and produce a deterministic excerpt. |
| `dedupe.ts` | Canonicalize URLs and detect near-duplicate titles via Jaccard over word trigrams. |
| `embeddings.ts` | `Embedder` interface + an OpenAI `text-embedding-3-small` implementation. |
| `snapshot.ts` | `SnapshotStore` interface + an R2-backed implementation. |

All I/O dependencies (`db`, `fetcher`, `snapshotStore`, `embedder`) are passed
in, so unit tests inject fakes and never touch the network.

Headlines are reserved durably before publisher-page enrichment, so a slow or
unavailable article page cannot block later source items from being collected.
Fresh article pages are enriched with bounded concurrency, and every cycle also
performs a bounded backfill pass over recent
rows missing a snapshot or embedding (syndication pointers are excluded),
including when feeds return `304`; recovered content is written back in place
and reported through `backfillAttempts`, `backfilled`, and
`backfillFailures`. Article-page failures and content-update failures remain
separate counters, so collection health is distinguishable from enrichment
health. Fresh enrichment also has a per-cycle budget; excess durable rows are
reported as `articleEnrichmentDeferred` and picked up by the next backfill.
Backfill candidates are selected round-robin by outlet so one broken publisher
cannot monopolize the repair budget.
`unknownOutlets` counts newly created outlet records while
`unresolvedOutlets` identifies items that were dropped because no outlet could
be resolved. Unexpected per-item failures are isolated and reported as
`itemFailures`, so one bad database or outlet operation does not abort the
rest of the topic batch. Fresh source validators are acknowledged only after
item processing; failed, unresolved, or unparseable responses clear validators
so the next run replays the source instead of hiding the item behind a `304` or
bypassing its configured fallback chain. If an article or syndication insert
returns no durable record, it is treated as an item failure and the source is
replayed.
Optional News API discovery is success-cache-throttled
per query and consumes a bounded number of result pages (three by default,
five at most), using `totalResults` to recover more in-window articles than
page one alone. Results are retained and marked partial when a later page
fails or the configured page cap is reached; `newsApiPagesFetched`,
`newsApiPartialFailures`, and `newsApiResultsTruncated` make that boundary
auditable. `newsApiNotModified` prevents a frequent ingest cron from
exhausting the provider quota while retaining the curated RSS lane.
RSS source caps are applied after topic relevance, age, and future-date
filtering, so an unrelated headline at the top of a broad feed cannot hide a
slightly older matching report. Parsing still has a hard 1,000-item bound per
response to keep malformed or unexpectedly large feeds within the Worker
budget.
When a primary source returns valid XML but no current, topic-relevant item,
the configured fallback chain is tried as well; a primary `304` also does not
prevent that check. Broad fallbacks can opt into the normal topic keyword
filter. If every fallback is unavailable, the healthy primary result is
retained rather than being misreported as a source failure.
Fresh embeddings are sent in bounded batches with
per-article fallback, and the OpenAI embedder applies timeout, `Retry-After`,
and transient-status retries before that fallback is used.
