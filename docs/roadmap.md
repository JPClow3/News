# Signal Ledger roadmap

> Phased delivery plan. Each phase ends with something demoable. Stack and architecture references: [architecture.md](./architecture.md), [data-model.md](./data-model.md), [bias-scoring.md](./bias-scoring.md).

## Phase 0 — Monorepo & Foundations

**Goal**: runnable skeleton with CI-quality checks.

- pnpm + Turborepo workspace, `apps/web`, `packages/*` per architecture doc
- Next.js 15 + React 19 + TS + Tailwind + shadcn/ui wired; Motion & ReactBits installed
- Drizzle schema from [data-model.md](./data-model.md) defined in [packages/db](../packages/db)
- Serwist PWA shell (installable, offline fallback), Sentry initialized
- Vitest + Playwright scaffolding, lint/typecheck pipeline

**Status**: Complete ✅. UI renders mock briefings, deltas, events with animated coverage bars, and 4-panel analysis sheets. Vitest unit tests pass.

## Phase 1 — Ingestion & Topic Feeds (`packages/ingestion`)

**Goal**: real articles flowing for the seed topic ("Russia–Ukraine War").

- **1.1 DB & Outlets Seed**: Generate Drizzle migrations; seed 50+ news outlets with AllSides/Ad Fontes baseline ratings (`-100..+100`) and the seed topic.
- **1.2 `@news/ingestion` Worker**: News API/RSS fetchers with ETag caching → clean text extraction → R2 snapshot (`.html.gz`) → deduplication (canonical URL + title similarity).
- **1.3 Embeddings**: pgvector embeddings (1536/768-dim) generated on insert.
- **1.4 Live Topic Feed**: Replace mock articles in `apps/web` with dynamic RSC feed reading from PostgreSQL.

**Exit**: Topic page renders live aggregated articles within minutes of publication.

## Phase 2 — Event Clustering & Coverage Splits (`packages/clustering`)

**Goal**: "Today's major developments" table dynamically clustered on real data.

- **2.1 `@news/clustering` Package**: Sliding 48h window vector similarity clustering (HNSW cosine similarity >= threshold).
- **2.2 Event Naming & Splits**: LLM prompt generates concise event titles; coverage split (L·C·R) computed using `@news/core` `computeCoverageSplit` with minimum article threshold (>=5).
- **2.3 Expandable Event Rows**: `EventsTable` rows expand to reveal member articles and their outlet distribution.
- **2.4 Admin Tooling**: Internal endpoint / UI to split or merge cluster anomalies.

**Exit**: Events table reflects real-world developments for the seed topic across a full news cycle.

## Phase 3 — Multi-Dimensional Article Analysis (`packages/analysis`)

**Goal**: Four transparent, explainable analysis panels on every canonical article.

- **3.1 `@news/analysis` Pipeline**: Structured LLM inference (validated via Zod `analysisSchema` in `@news/core`):
  - *Panel 1 (Framing)*: Axis score (-100..+100), confidence (0..100), baseline deviation statement.
  - *Panel 2 (Language)*: Emotionality level + examples, attribution style, loaded terms.
  - *Panel 3 (Source Quality)*: Itemized checklist (named sources, primary docs, multiple sides, anonymous sources) + overall grade.
  - *Panel 4 (Framing Prose & Peer Comparison)*: Emphasis narrative grounded in quotes, plus peer comparison against cluster siblings.
- **3.2 Model & Prompt Versioning**: Every row tracks `model_id` and `prompt_version`; failed runs recorded for retry.
- **3.3 UI Integration**: Real analysis data powers the slide-over `AnalysisSheet` with low-confidence handling and evidence citations.

**Exit**: Clicking any article card renders real 4-panel analysis data with verified baseline comparisons.

## Phase 4 — Autonomous Briefings & Deltas (`packages/briefing`)

**Goal**: "I want to understand what is happening right now" answered in 30 seconds with complete traceability.

- **4.1 Situation Summary**: Daily executive summary markdown generated from recent major developments and articles.
- **4.2 Delta Computation**: Diff engine comparing today's state against yesterday's model (`↑`, `↓`, `→`, `NEW`).
- **4.3 Traceability Linkage**: Every delta links to `source_article_ids`; UI provides a slide-over evidence view.
- **4.4 Freshness Heuristic**: Throttled regeneration on significant new coverage.

**Exit**: Topic page matches the canonical specification in [product-spec.md](./product-spec.md) on live pipeline data.

## Phase 5 — Multi-Topic Scaling, Directory & User Accounts

**Goal**: Multi-topic directory and personalization.

- **5.1 Dynamic Topic Routes**: `/topics/[slug]` dynamic routing; `/topics` search and discovery directory.
- **5.2 Neon Auth & Follows**: User authentication; follow/unfollow topics; personalized `/dashboard`.
- **5.3 Cloudflare Cron Dispatcher**: Wire `scheduled()` handler to dispatch cron intervals to pipeline stages.

**Exit**: Users can register, follow multiple topics, and access personalized daily intelligence dashboards.

## Phase 6 — PWA Productization & Hardening

**Goal**: Production-ready reliability and offline capability.

- **6.1 Offline Briefing Cache**: Serwist service worker caches followed topic briefings and analysis panels for offline reading.
- **6.2 Production Guardrails**: Sentry alert thresholds, token/cost monitoring, per-outlet fetch budget enforcement.
- **6.3 Quality Spot-Checks**: Human evaluation tooling comparing LLM scores against labeled ground truth samples.

**Exit**: Installable PWA with full offline briefing access and automated error alerting.

## Post-MVP Backlog

- Non-English source ingestion & cross-lingual analysis
- Push alerts for major deltas on followed topics
- Historical topic timelines ("how we got here")
- User feedback loop on analyses (agree/disagree signals feeding calibration)
- Automated outlet baseline recalibration from accumulated article scores
