# Data Model

> Drizzle schema design for Neon Postgres with pgvector. Tables are grouped by pipeline stage ([architecture.md](./architecture.md)). This is the implementation blueprint — column types use Postgres/Drizzle conventions.

## Entity Relationships

```
users ──< follows >── topics
topics ──< briefings (1 per topic/day)
topics ──< articles ──< analyses (versioned)
topics ──< events ──< event_articles >── articles
outlets ──< articles        outlets ── outlet_baselines
articles ── embeddings (pgvector)
feed_cache ── feed validators and fetch outcomes
topics ──< ingest_runs (per-topic audit)
topics ──< intelligence_runs (per-stage audit)
intelligence_runs ──< intelligence_attempts (provider retry audit)
```

## Tables

### Identity & Following

**users** — managed by Neon Auth; mirrored here by id only.

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | matches Neon Auth subject |
| created_at | timestamptz | |

**follows**

| Column | Type | Notes |
|---|---|---|
| user_id | uuid FK→users | composite PK (user_id, topic_id) |
| topic_id | uuid FK→topics | |
| created_at | timestamptz | |

### Topics & Outlets

**topics**

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| slug | text unique | `russia-ukraine-war` |
| display_name | text | `Russia–Ukraine War` |
| icon | text | emoji or asset key |
| query | jsonb | search terms / feed config used by ingestion |
| status | enum(`active`,`paused`) | ingestion switch |
| created_at | timestamptz | |

**outlets**

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| name | text unique | `The New York Times` |
| domain | text unique | `nytimes.com` |
| source_kind | enum | `publisher`, `first_party`, `research`, `government`, `wire`, `aggregator`, `social`, or `unknown`; provenance only, not a truth score |
| baseline_lean | smallint | −100…+100, nullable when unknown |
| baseline_source | text | provenance, e.g. `allsides-2026-01` |
| baseline_confidence | smallint | 0–100 |

### Articles & Analysis

**articles**

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| topic_id | uuid FK→topics | |
| outlet_id | uuid FK→outlets | |
| canonical_url | text | normalized URL; unique together with `topic_id` so one article can feed multiple topics |
| title | text | |
| author | text | nullable |
| published_at | timestamptz | from source |
| fetched_at | timestamptz | last source/enrichment touch; drives stale-briefing invalidation |
| snapshot_key | text | R2 object key of raw content |
| excerpt | text | cleaned scrape excerpt used by the live feed and embeddings |
| word_count | integer | |
| dedupe_of | uuid FK→articles | syndication pointer, nullable |

**feed_cache** — one row per configured RSS/Atom URL, retaining `etag`,
`last_modified`, `checked_at`, `last_status`, and a bounded `last_error` so
unchanged feeds can return `304 Not Modified` without being downloaded again.

**ingest_runs** — one durable row per topic execution. A row starts as
`running`, is finalized as `ok`, `partial`, or `failed`, and retains numeric
counters plus bounded error messages. A stale `running` row identifies an
interrupted run for operational retry/alerting.

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| topic_id | uuid FK→topics | |
| started_at | timestamptz | |
| finished_at | timestamptz | nullable for interrupted runs |
| status | enum(`running`,`ok`,`partial`,`failed`) | |
| metrics | jsonb | numeric ingest counters |
| errors | jsonb | bounded error strings |

**intelligence_attempts** — one row per provider request attempt. Retryable
responses are recorded as `retrying` with the applied backoff; successful and
terminal failed attempts are retained with HTTP status, duration, and bounded
error text. `article_id` is populated for Analyze requests and null for a
topic-level Brief request.

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| run_id | uuid FK→intelligence_runs | |
| stage | enum(`cluster`,`analyze`,`brief`) | deterministic Cluster has no provider attempts today |
| article_id | uuid FK→articles | nullable for topic-level Brief requests |
| provider | text | currently `openai` |
| attempt | integer | 1-based request attempt |
| status | enum(`succeeded`,`retrying`,`failed`) | |
| http_status | smallint | nullable for network failures |
| error_message | text | bounded provider error |
| backoff_ms / duration_ms | integer | applied delay and request duration |
| created_at | timestamptz | |

**intelligence_runs** — one durable row per topic and downstream stage
execution. Cluster, Analyze, and Brief rows start as `running` and are
finalized as `ok`, `partial`, or `failed`. A stale `running` row identifies an
interrupted stage; counters and bounded errors make retries diagnosable without
reconstructing state from logs.

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| topic_id | uuid FK→topics | |
| stage | enum(`cluster`,`analyze`,`brief`) | |
| started_at / finished_at | timestamptz | finished nullable for interrupted runs |
| status | enum(`running`,`ok`,`partial`,`failed`) | |
| model_id | text | nullable for deterministic clustering |
| metrics | jsonb | processed/succeeded/failed/skipped/duration counters |
| errors | jsonb | bounded error strings |

**article_embeddings** (pgvector)

| Column | Type | Notes |
|---|---|---|
| article_id | uuid PK/FK→articles | 1:1 |
| embedding | vector(1536) | HNSW-indexed |
| model | text | embedding model id |

**analyses** — versioned output of the Analyze step

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| article_id | uuid FK→articles | |
| version | integer | latest wins per article |
| framing_score | smallint | −100…+100 |
| framing_confidence | smallint | 0–100 |
| framing_label | text | `Lean Left` |
| language_findings | jsonb | emotional/attribution/loaded-term structure |
| quality_checklist | jsonb | itemized ✓/△/✗ findings + grade |
| framing_prose | text | emphasis explanation |
| comparison_prose | text | peer-context narrative (generated post-clustering) |
| model_id | text | LLM used |
| prompt_version | text | prompt template id |
| status | enum(`ok`,`failed`) | failed kept for retry audit |
| created_at | timestamptz | |

Unique: `(article_id, version)`.

### Events (clusters)

**events**

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| topic_id | uuid FK→topics | |
| title | text | `Russian drone attack` — LLM-generated |
| first_seen_at / last_updated_at | timestamptz | cluster window |
| coverage_l / coverage_c / coverage_r | smallint | percentages, sum ≈ 100 |
| is_major | boolean | surfaces in "major developments" |

**event_articles** — membership

| Column | Type | Notes |
|---|---|---|
| event_id | uuid FK→events | composite PK |
| article_id | uuid FK→articles | |
| similarity | real | score at assignment time |

### Briefings & Deltas

**briefings**

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| topic_id | uuid FK→topics | |
| briefing_date | date | one per (topic, day) |
| situation_md | text | "Today's situation" markdown |
| updated_at | timestamptz | freshness display |
| model_id / prompt_version | text | provenance |

Unique: `(topic_id, briefing_date)`.

**deltas**

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| briefing_id | uuid FK→briefings | |
| direction | enum(`up`,`down`,`flat`,`new`) | ↑ ↓ → NEW |
| statement | text | `Russian drone activity increased` |
| source_article_ids | uuid[] | traceability to evidence |
| rank | smallint | display order |

## Indexing Strategy

- `articles(topic_id, published_at DESC)` — feed queries
- HNSW on `article_embeddings.embedding` — clustering & comparisons
- `analyses(article_id) WHERE status='ok'` — latest-analysis lookups
- `events(topic_id, last_updated_at DESC)` — major developments list
- `intelligence_runs(topic_id, stage, started_at)` — stage health and retry history
- `intelligence_attempts(run_id, created_at)` — provider attempt timeline
- `follows(user_id)` — dashboard feeds

## Migration Notes

- pgvector extension enabled per Neon branch; embedding dimension fixed at 1536 until a model change forces a migration (re-embed strategy documented in [architecture.md](./architecture.md)).
- All enums via Drizzle `pgEnum`; JSONB payloads validated by Zod schemas in `packages/core` before insert.
- Migration `0007_conscious_zaladane` adds the `outlets.source_kind` provenance lane used to qualify analysis and briefing evidence.
