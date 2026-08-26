# Architecture

> Target architecture for the topic intelligence PWA. Documentation phase — decisions recorded here guide implementation.

## System Overview

```
                        ┌──────────────────────────────────────────────┐
                        │                CLOUDFLARE EDGE               │
                        │                                              │
  User ──► Pages/Workers│  Next.js app (OpenNext)                      │
                        │   ├─ RSC topic pages                         │
                        │   └─ /api/* route handlers                   │
                        │                                              │
                        │  Cron triggers (ingestion + analysis jobs)   │
                        └──────┬───────────────────────┬───────────────┘
                               │                       │
                    ┌──────────▼─────────┐    ┌────────▼────────┐
                    │   NEON POSTGRES    │    │ CLOUDFLARE R2   │
                    │  + pgvector        │    │ raw article     │
                    │  topics, events,   │    │ snapshots,      │
                    │  articles,         │    │ generated assets│
                    │  analyses, vectors │    └─────────────────┘
                    └────────▲───────────┘
                             │
              ┌──────────────┴───────────────┐
              │      PIPELINE WORKERS        │
              │  1. Ingest (fetch, parse,    │
              │     dedupe, embed)           │
              │  2. Cluster (event grouping) │
              │  3. Analyze (LLM bias/lang/  │
              │     quality panels)          │
              │  4. Brief (situation summary │
              │     + deltas per topic/day)  │
              └──────────────┬───────────────┘
                             │
                    News APIs · RSS · outlet feeds
```

## Stack Decisions

| Layer | Choice | Rationale |
|---|---|---|
| Framework | Next.js App Router on Workers via OpenNext | RSC streaming for briefings; edge cron for pipelines |
| UI | Tailwind + shadcn/ui + Radix + ReactBits + Motion | Meter/gauge components need animation and accessible primitives |
| PWA | Serwist | First-class Next.js service-worker integration; offline briefing cache |
| DB | Neon Postgres + pgvector | Serverless driver fits Workers; vector search powers event clustering & comparisons |
| ORM | Drizzle | Type-safe schema shared across app and pipeline packages |
| Auth | Neon Auth | Managed, colocated with the database |
| Storage | Cloudflare R2 | Raw HTML/text snapshots of articles for auditability & re-analysis |
| Errors | Sentry (app + pipelines) | Pipeline failures must be observable |
| Testing | Vitest (unit), Playwright (e2e) | Vitest for scoring logic; Playwright for topic page flows |

## Monorepo Layout

pnpm workspaces + Turborepo:

```
apps/
  web/            # Next.js app (UI, API routes, shared components in src/components)
packages/
  db/             # Drizzle schema + migrations (pgvector)        [implemented]
  core/           # domain types + scoring logic (Topic, Analysis, Delta) [implemented]
  ingestion/      # fetch → parse → dedupe → embed               [planned]
  clustering/     # event clustering (vector similarity + recency window) [planned]
  analysis/       # LLM analysis: framing, language, quality panels [planned]
  briefing/       # situation summary generation + delta computation [planned]
tooling/
  tsconfig/       # shared TS config
```

Dependency rule: `apps/web` may import from all packages; packages depend only on `core` and `db` — never on each other's internals. UI primitives live in `apps/web/src/components/ui` (shadcn-style) since only the web app consumes them today.

## Data Flow

1. **Ingest** (cron, every N minutes): pull from news APIs/RSS for all active topics → extract clean text → store snapshot in R2 → normalize into `articles` rows.
2. **Dedupe**: URL canonicalization + title/embedding similarity; syndicated copies link to a canonical article.
3. **Embed**: article text → embedding vector (`pgvector`) stored with the row.
4. **Cluster**: within each topic, group recent articles into `events` using embedding similarity above threshold inside a time window; assign human-readable event titles (LLM-generated).
5. **Analyze** (per new article): LLM produces the four analysis dimensions (see [bias-scoring.md](./bias-scoring.md)); results stored in `analyses`, keyed to article + model version.
6. **Brief** (per topic): generate/refresh today's situation summary; diff against yesterday's model to produce deltas; compute per-event coverage splits from member analyses.
7. **Serve**: topic page reads precomputed briefing, deltas, events, and analyses — no LLM calls in the request path.

## Key Design Decisions

- **Precompute everything.** The request path is pure reads; all LLM/vector work happens in pipeline workers. Briefings render instantly and work offline.
- **Snapshots in R2** make every score auditable and re-runnable when prompts improve (re-analyze without re-fetching).
- **Model versioning.** Every analysis and briefing stores the prompt/model version that produced it; UI can disclose it ("analysis generated by vX").
- **Coverage split** per event is computed from member articles' outlet baselines blended with article-level scores — never hand-authored.
- **Deltas are first-class data**, not client-side diffs: they are generated during the Brief step with source-article references, so "what changed" is always traceable.

## Scaling Notes

- Ingestion volume is bounded by active topics × sources; start with per-topic serial fetches, move to queues only if needed.
- pgvector HNSW index on article embeddings; cluster within `(topic, 48h)` partitions to keep candidate sets small.
- Neon branch-per-environment (main/prod) for safe migration testing.

## Cross-Cutting Concerns

- **Observability**: Sentry traces span API routes and pipeline steps; every pipeline run is logged with counts (fetched, deduped, clustered, analyzed).
- **Rate limits & politeness**: per-outlet fetch budgets; respect robots.txt; cache RSS etags.
- **Cost control**: analysis runs once per canonical article; embeddings batched; briefing regeneration throttled by significance-of-change heuristics.
