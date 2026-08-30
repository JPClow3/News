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
| canonical_url | text unique | normalized URL |
| title | text | |
| author | text | nullable |
| published_at | timestamptz | from source |
| fetched_at | timestamptz | |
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
- `follows(user_id)` — dashboard feeds

## Migration Notes

- pgvector extension enabled per Neon branch; embedding dimension fixed at 1536 until a model change forces a migration (re-embed strategy documented in [architecture.md](./architecture.md)).
- All enums via Drizzle `pgEnum`; JSONB payloads validated by Zod schemas in `packages/core` before insert.
