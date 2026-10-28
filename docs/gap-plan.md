# Signal Ledger gap plan

This is the executable gap list for the current repository. The product and
architecture documents describe the intended end state; this file records the
smaller tasks that can be completed and verified independently.

## Completed in this pass

| Task | Evidence | Result |
|---|---|---|
| Use real database articles on topic pages | `apps/web/src/lib/server/topic-view.ts` and `apps/web/src/lib/server/db.ts` | When `DATABASE_URL` is available, RSC topic pages load recent articles and outlet baselines from Postgres. The page explicitly says when a briefing or analysis has not been generated yet. |
| Never present fixture news as production data | `apps/web/src/lib/server/topic-view.ts`, `apps/web/src/components/live-data-unavailable.tsx`, and the page routes | Fixture data is limited to development/test or an explicit E2E opt-in. A production request without `DATABASE_URL` fails closed with a live-data-unavailable state instead of rendering invented reports. |
| Stop unknown topic URLs falling through to Russia | `getExactTopicBySlug()` and `/topic/[slug]` | Unknown mock slugs return 404; database-backed slugs remain dynamically routable. |
| Read Worker secrets from the correct runtime boundary | `runtime-env.ts`, cron route, and auth tests | `CRON_SECRET`, `DATABASE_URL`, and `OPENAI_API_KEY` can come from Cloudflare bindings as well as local `process.env`. |
| Add a truthful readiness check | `/api/health/ready` and route tests | Liveness stays cheap at `/api/health`; collection readiness returns 503 until the database probe, core News tables, and durable snapshot binding are available, while optional intelligence-key state is exposed separately. |
| Avoid scheduled no-ops | both Wrangler configs and `cf-worker.ts` | Wrangler schedules ingest, durable clustering, provider-backed analysis, and briefing stages; each scheduled stage now has an implementation and result counters. |
| Make the ingest path observable and cache-friendly | `packages/ingestion`, `packages/db`, and the scheduled handler | Feed `ETag`/`Last-Modified` validators persist across runs, transient fetches honor `Retry-After` with bounded backoff, scrape excerpts reach live topic pages, unknown domains can be created without a false bias baseline, unresolved outlets are distinguished from newly created outlets, and structured counters expose feed/snapshot/embedding failures. |
| Add safe pipeline contracts | `packages/clustering`, `packages/analysis`, and `packages/briefing` | Deterministic clustering, validated analysis payloads, and briefing/delta evidence membership are covered by unit tests. These contracts do not fabricate provider output. |
| Preserve useful coverage during feed and model failures | `packages/ingestion`, `packages/briefing`, and `apps/web/src/lib/server/topic-view.ts` | Feed fetching is bounded-concurrent, common RSS metadata is retained, topic matching includes URL/GUID/categories, stale archive items are capped, same-run syndication dedupe is complete, and live pages show a clearly labelled linked evidence digest while provider output is unavailable. |
| Prevent stale briefings from masking fresh evidence | `apps/web/src/lib/server/db.ts` and `apps/web/src/lib/server/topic-view.ts` | A provider briefing is only presented as current when no newer article has been fetched; otherwise the page shows the linked extractive digest until the next successful briefing, while the prior briefing remains in history. |
| Expose pipeline freshness to monitors | `apps/web/src/app/api/health/pipeline`, `apps/web/src/lib/server/pipeline-health.ts`, and the run ledgers | A read-only probe reports per-topic ingest/cluster/analyze/brief health, detects stale and interrupted runs, sanitizes errors to counts, and returns `503` for degraded pipeline state without changing liveness semantics. |
| Persist durable story context | `packages/clustering`, `apps/web/src/lib/server/intelligence.ts`, and `apps/web/src/lib/server/db.ts` | Recent vector clusters reuse matching events, persist memberships and coverage splits, supply peer context to analysis and briefing prompts, and expire stale major-event reads after the rolling window. |
| Add provider-backed intelligence workers | `packages/analysis`, `packages/briefing`, `apps/web/src/lib/server/intelligence.ts`, and `cf-worker.ts` | JSON-mode OpenAI adapters, schema validation, failed-analysis audit rows, evidence-bounded briefing deltas, idempotent same-day briefing upserts, manual cron route, and a single 2-hourly cron that chains ingest -> cluster -> analyze -> brief are implemented; missing provider configuration is recorded per topic/stage. |
| Make downstream runs durably auditable | `packages/db`, `apps/web/src/lib/server/intelligence.ts`, and migration `0004_wandering_dark_beast` | Every topic/stage execution records lifecycle status, model provenance, counters, bounded errors, and interrupted `running` state; audit write failures do not stop the pipeline, and isolated topic failures do not suppress later topics. |
| Persist provider retry outcomes | `packages/analysis`, `packages/briefing`, `apps/web/src/lib/server/intelligence.ts`, and migration `0005_loose_shotgun` | Each provider attempt records success, retry, or terminal failure, HTTP/network details, request duration, and applied backoff; retryable responses honor `Retry-After` with bounded exponential fallback. |
| Refresh analysis when context improves | `apps/web/src/lib/server/intelligence.ts` and `packages/analysis` | Prompt upgrades create versioned re-analysis, and articles receive a follow-up analysis when clustering later supplies peer evidence for comparison prose. |
| Add discovery-source failover | `packages/ingestion`, `packages/db/src/seed.ts`, and Worker runtime bindings | Invalid or retired RSS endpoints can fall through to ordered alternates; RSS 1.0 is supported; optional News API discovery broadens recall without making curated publisher feeds depend on a key. |
| Do not let a quiet primary mask a working fallback | `packages/ingestion` and ingest tests | A valid but stale/irrelevant primary, including a conditional `304`, allows the configured fallback to be checked; if the fallback is unavailable, the healthy primary remains non-failed. |
| Make source health repeatable | `scripts/audit-feeds.mjs`, `package.json`, `.github/workflows/source-audit.yml`, and `docs/ingestion-sources.md` | A bounded command audits every configured primary and fallback URL with the same parser and negotiation headers as ingestion, uses three retry attempts, emits machine-readable transport, parse, and freshness counts (including valid-but-stale sources), fails when a source is unavailable/unparseable or an entire topic has no fresh source, and runs every six hours with an artifact report. |
| Avoid silent high-volume discovery truncation | `packages/ingestion`, `cf-worker.ts`, and ingest tests | News API discovery follows `totalResults` through bounded pagination, preserves page-one results when later pages fail, records page counts, partial failures, and configured-cap truncation, and RSS caps are applied after relevance/freshness filtering. |
| Preserve replayability after item failures | `packages/ingestion` and ingest tests | Fresh RSS/API validators are committed only after item outcomes are processed; failed, unresolved, or unparseable responses clear validators so a later cron cannot hide unpersisted evidence or bypass fallback URLs behind `304`. |
| Keep collection available without embedding credentials | `apps/web/src/lib/server/ingest.ts`, `packages/ingestion`, and ingest tests | Missing `OPENAI_API_KEY` no longer aborts source collection; articles and snapshots are retained, the run reports partial embedding enrichment, and later runs can repair vectors. |
| Repair incomplete article enrichment | `packages/ingestion`, `packages/db`, and the ingest run counters | Recent rows missing snapshots or embeddings are retried in a bounded pass, including after feed `304`; recovery updates the existing row, advances freshness so briefings cannot stay stale, and never creates a duplicate or duplicate syndication snapshot. |
| Preserve original publisher routes for recovery | `packages/db` migration `0008_nosy_nextwave` and `packages/ingestion` | Articles retain the feed/API URL separately from the canonical dedupe identity, so a later enrichment retry can use route-affecting parameters that canonicalization removed. |
| Bound embedding throughput and retries | `packages/ingestion/src/embeddings.ts` and the ingest loop | Fresh inputs use bounded provider batches with timeout/status retries and per-article fallback, keeping large feed cycles within the Worker budget while preserving recoverable items. |
| Require traceable generated situation prose | `packages/briefing`, `apps/web/src/lib/server/intelligence.ts`, and `situation-briefing.tsx` | Each generated situation paragraph must cite an exact URL from the supplied article evidence; unknown citations are rejected before persistence and validated links remain usable in the topic card. |
| Prefer complete evidence in generated digestions | `apps/web/src/lib/server/intelligence.ts` and its tests | The bounded R2 read budget is spent on available article snapshots before feed excerpts, while retaining the existing development and outlet-diversity ordering. |
| Diversify extractive fallback by development | `packages/briefing` and `apps/web/src/lib/server/topic-view.ts` | When provider output is unavailable, the fallback uses durable event memberships as well as outlet diversity so syndicated copies do not crowd out distinct recent developments. |
| Preserve structured delta history in briefing prompts | `apps/web/src/lib/server/intelligence.ts` and `packages/briefing` | Refreshes now provide prior delta direction and supporting article IDs as a comparison baseline, while requiring each current delta to be re-justified by current evidence. |
| Throttle briefing refreshes by significance | `apps/web/src/lib/server/intelligence.ts` and its tests | Briefings refresh immediately for independent coverage, multiple new reports, major events, or a new day, while a lone same-source update is deferred only up to a six-hour staleness ceiling. |
| Preserve source provenance in digestion | `packages/core`, `packages/db`, `packages/ingestion`, `packages/analysis`, and `packages/briefing` | Outlets retain a source-kind lane and known syndications retain their parent article; first-party, research, government, wire, aggregator, social, unknown, and syndicated rows are explicitly qualified in analysis and briefing evidence rather than treated as interchangeable corroboration. |
| Keep syndications from inflating corroboration | `apps/web/src/lib/server/intelligence.ts`, `apps/web/src/lib/server/db.ts`, and `topic-view.ts` | Major-event status, coverage splits, event source counts, briefing freshness, and full-text prioritization now use original reports for independent-coverage signals while retaining syndicated rows as labeled evidence. |
| Avoid duplicate LLM analysis for syndications | `apps/web/src/lib/server/intelligence.ts` | The analysis worker only spends provider budget on independent reports; known syndicated copies remain available to the briefing as explicitly labeled secondary evidence. |
| Bound article-analysis latency | `apps/web/src/lib/server/intelligence.ts` | Provider-backed article analysis runs at bounded concurrency three while retaining per-article versioning, retries, and failure-audit rows. |
| Preserve cross-topic discovery coverage | `packages/db/src/schema.ts`, `packages/ingestion`, and migration `0006_overconfident_prism` | Canonical URLs are unique per topic rather than globally, so one publisher report can be retained and digested independently by every matching topic; per-item write failures are isolated and counted. |
| Keep high-volume collection within the Worker budget | `packages/ingestion` and the ingest run metrics | Headlines are reserved before enrichment, fresh page work is bounded to 40 rows per topic with newest-first priority, and deferred rows remain recoverable through the snapshot-null backfill queue. |
| Prevent recovery starvation by one outlet | `packages/ingestion` and its regression tests | Incomplete article enrichment is repaired round-robin by outlet, preserving newest-first order within each outlet while allowing other publishers to make progress during a prolonged outage. |
| Make individual source transport health monitorable | `apps/web/src/lib/server/pipeline-health.ts`, `/api/health/pipeline`, and its tests | The runtime probe exposes per-topic RSS/Atom and News API cache state as `ok`, `failed`, `stale`, or `missing`, avoids leaking raw error text, and degrades the aggregate signal only when a topic has no transport-healthy collection lane. |
| Make missing recall capacity explicit | `packages/ingestion`, `/api/health/ready`, and the Worker counters | Topics with no active RSS or discovery source fail closed; configured-but-uncredentialed optional News API lanes are reported as skipped without making a healthy RSS-only run fail. |
| Surface fully failed scheduled runs | `apps/web/src/cf-worker.ts` and `docs/devops.md` | The Worker preserves structured failure logs, awaits the scheduled task, and rethrows configuration or fully failed topic/stage errors so cron monitoring cannot record them as successful invocations. |
| Verify real collection persistence and readiness in CI | `.github/workflows/ci.yml`, `scripts/db-smoke.mjs`, `apps/web/src/lib/server/database-readiness.ts`, and `packages/db/src/node.ts` | A pgvector Postgres service applies committed migrations, verifies the same database/schema probe used by `/api/health/ready`, seeds the source catalog, runs one ingest through the real database adapter, and verifies the persisted article, snapshot metadata, and conditional feed cache. |
| Regression-test the production data boundary | `.github/workflows/ci.yml` and `scripts/app-server-smoke.mjs` | CI starts the built app without `DATABASE_URL` or fixture opt-in and verifies the HTTP page explicitly refuses to show demo reports. |

## Next achievable tasks

### P0 — make ingestion production-safe

- The conditional feed cache, production R2 requirement, and structured ingest
  metrics are implemented above. Keep the acceptance tests when changing the
  fetcher or scheduled handler. The optional News API lane remains disabled
  until its Worker secret is provisioned.

### P1 — complete the remaining intelligence pipeline work

- Add significance heuristics around `@news/analysis` after cluster and source
  volume patterns have been observed in production; peer comparison refreshes
  and versioned analysis upserts are implemented above.
- The live loader already reads briefings, deltas, events, memberships, and
  latest successful analyses; it reports pending stages when those rows do not
  exist.

### Remaining product/platform work

- Persist follows and user identity through Neon Auth; replace local-only
  follows/saved articles with authenticated server mutations.
- Add an application-server smoke fixture for `/api/health/ready` against the
  seeded Postgres service; the browser suite already covers liveness, unknown
  topics, and the local demo fallback.

## Explicit residuals

The request path now reads persisted briefings, deltas, event memberships, and
validated analyses when those pipeline rows exist. Until a provider briefing
exists, it presents a labelled extractive digest made only from linked report
titles/excerpts. Authenticated follow mutations, production secret provisioning,
and live Neon/R2 migration application remain operational follow-ups. The code
fails closed and never presents fixture news or an extractive fallback as an
LLM-generated briefing.
