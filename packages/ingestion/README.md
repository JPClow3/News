# @news/ingestion — Signal Ledger ingest pipeline

> Ingest pipeline: fetch → parse → dedupe → snapshot → embed.

This package powers the Ingest stage of the architecture (see
[`docs/architecture.md`](../../docs/architecture.md)). The web app's
`scheduled()` cron handler calls `runIngestForAllTopics()` every 2 hours in production, as the first stage of the chained pipeline run. Staging has no crons.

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
health. A failed or blocked article fetch is logged and left for a later
backfill; it does not fail the topic run. Bloomberg, The New York Times, the
Financial Times, Axios, OpenAI, CBC, NPR, and the Council of the EU are skipped
outright because those hosts consistently refuse Worker fetches (403/520), and
retrying them every backfill only spent subrequests and database time. RSS collection for them still runs. Fresh enrichment also has a per-cycle budget; excess durable rows are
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
temporarily throws, the conflict-safe write is retried up to three times. If it
still returns no durable record or fails, it is treated as an item failure and
the source is replayed.
Optional News API discovery is success-cache-throttled
per query and consumes a bounded number of result pages (three by default,
five at most), using `totalResults` to recover more in-window articles than
page one alone. Results are retained and marked partial when a later page
fails or the configured page cap is reached; `newsApiPagesFetched`,
`newsApiPartialFailures`, and `newsApiResultsTruncated` make that boundary
auditable. `newsApiNotModified` prevents a frequent ingest cron from
exhausting the provider quota while retaining the curated RSS lane.
`newsApiConfigured` and `newsApiSkipped` make missing optional discovery
capacity visible without treating a healthy RSS-only run as failed. A topic
with neither an active RSS source nor an enabled discovery lane fails closed.
`fetched` is the parsed item count after the parser safety bound; `selected` is
the count retained after topic relevance, freshness, and per-source caps. This
separates a quiet/filtering outcome from a transport failure in run metrics.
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
and transient-status retries before that fallback is used. The default RSS and JSON transport client allows 20 seconds per attempt and
makes up to three attempts for transient network, rate-limit, and server
failures. Article HTML uses a shorter bound: 10 seconds and two attempts.
Source-specific settings can tighten those bounds for slower discovery lanes.
