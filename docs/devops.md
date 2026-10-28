# DevOps

> Signal Ledger operational guide: environments, CI/CD, deployments, secrets, cron pipelines, and local Docker parity. Detailed step-by-step deployment procedures live in [deployment.md](./deployment.md); infrastructure internals (bindings, caches, scaling) live in [infrastructure.md](./infrastructure.md).

## Environments

| Environment | Worker name | Trigger | Data | Purpose |
|---|---|---|---|---|
| Local | `wrangler dev` (miniflare) | manual | Neon dev branch or docker compose Postgres | Development, binding parity |
| Preview | `news-staging` | push to `main` | Neon staging branch, `news-snapshots-staging` R2 | Integration testing of the ingest, cluster, analysis, and briefing stages |
| Production | `news` | version tag `v*` / manual approval | Neon main branch, `news-snapshots` R2 | Real users |

Neon branches mirror this: `main` (prod) ← `staging` ← per-feature branches. Migrations are always tested on the staging branch before the prod branch.

## Toolchain

| Tool | Role |
|---|---|
| pnpm 11 + Turborepo | Workspace tasks and caching |
| Wrangler 4 | Workers config, local runtime (workerd), deploys |
| @opennextjs/cloudflare | Converts `next build` output into a Workers bundle |
| GitHub Actions | CI quality gates and CD pipelines |
| Docker / Compose | Containerized app + pgvector Postgres for local parity |

## Commands

```bash
# ── Everyday development
pnpm dev                    # Next.js dev server with Cloudflare bindings via initOpenNextCloudflareForDev
pnpm build                  # turbo build across workspace
pnpm lint / typecheck / test

# ── Cloudflare
pnpm build:cf               # next build → OpenNext worker bundle in apps/web/.open-next
pnpm preview:cf             # run the built bundle in local workerd
pnpm deploy:staging         # opennextjs-cloudflare deploy --env staging
pnpm deploy:prod            # opennextjs-cloudflare deploy (top-level = production)

# ── Database
pnpm db:generate            # drizzle-kit generate migrations
pnpm db:migrate             # apply committed migrations to DATABASE_URL
pnpm db:push                # push schema to DATABASE_URL target
pnpm db:smoke               # seed Postgres and verify real ingest persistence
pnpm app:smoke              # verify a production-style server refuses fixture news

# ── Docker parity stack
docker compose up -d        # web on :3000 + pgvector Postgres on :5432
docker compose logs -f web
docker compose down -v      # stop and wipe volume
```

## CI/CD Pipeline

```mermaid
flowchart LR
    subgraph repo[GitHub repository]
        PR[Pull request] --> CI[ci.yml]
        PUSH[Push to main] --> CI2[deploy.yml]
        TAG[v* tag] --> CI2
    end

    CI --> Q["quality job<br/>lint · typecheck · test"]
    CI --> E2E["e2e job<br/>Playwright chromium"]
    CI --> DB["database-smoke job<br/>pgvector migrations + ingest"]
    CI --> DOCKER["docker job<br/>image build smoke test"]

    CI2 --> GATE["quality-gate job"]
    GATE -->|"main"| STG["deploy-staging<br/>opennextjs-cloudflare deploy -e staging"]
    GATE -->|"v* tag"| PROD["deploy-production<br/>upload version → 10% canary → promote"]

    STG --> OK1{{staging worker}}
    PROD -->|"failure"| RB[rollback]
    PROD --> OK2{{production worker}}
```

### ci.yml — quality gates

Runs on every pull request and push to `main`. Four parallel jobs:

1. **quality** (20 minute cap) — `pnpm install --frozen-lockfile`, turborepo `build`, then `lint`, `typecheck`, `test`, and a production data-boundary smoke with no database or fixture opt-in.
2. **e2e** (20 minute cap) — Playwright chromium with browser cache; uploads `playwright-report/` artifact on failure.
3. **database-smoke** (15 minute cap) — starts pgvector Postgres, applies committed migrations, checks the same database/schema probe used by `/api/health/ready`, seeds the catalog, and runs a real collection persistence smoke through the native database adapter.
4. **docker** (20 minute cap) — builds the production image with GHA cache to catch Dockerfile regressions. It does not install pnpm on the runner.

The three Node jobs each restore the same `actions/setup-node` pnpm store cache (`cache: pnpm`, keyed by `pnpm-lock.yaml`) and install with `--prefer-offline`. A cache hit links packages from that store instead of downloading them again. The jobs stay parallel; copying `node_modules` between them would be larger than the store restore. Docker keeps its own image-layer cache.

### deploy.yml — continuous delivery

```mermaid
sequenceDiagram
    autonumber
    participant Dev as Developer
    participant GH as GitHub Actions
    participant CF as Cloudflare API
    participant W as Workers

    Dev->>GH: merge PR to main
    GH->>GH: quality-gate (build/lint/typecheck/test)
    GH->>CF: opennextjs-cloudflare deploy --env staging
    CF->>W: new staging deployment (ingest + intelligence crons)
    Note over W: staging validates migrations + pipeline cadence

    Dev->>GH: push v1.4.0 tag
    GH->>GH: quality-gate
    GH->>CF: wrangler versions upload
    GH->>CF: versions deploy (gradual)
    CF->>W: 10% traffic for warmup window
    GH->>CF: promote (wrangler deploy)
    CF->>W: 100% traffic
    Note over GH,W: any step fails → wrangler rollback
```

Production uses gradual rollouts: the new version is uploaded first (`upload:cf`), shifted to a small percentage via `wrangler versions deploy`, then promoted to 100%. A failed promotion triggers `wrangler rollback`, which re-points traffic at the previous healthy version instantly (no rebuild).

### Required secrets

| Secret | Scope | Used by |
|---|---|---|
| `CLOUDFLARE_API_TOKEN` | repo secret | Both deploy jobs — needs Workers Scripts:Edit, R2 Storage:Edit |
| `CLOUDFLARE_ACCOUNT_ID` | repo secret | Both deploy jobs |

GitHub environment `production` should additionally require manual approval (Settings → Environments → production → Required reviewers), making tag-pushes a two-step process by default.

## Cron Pipelines

Cron triggers are declared in `apps/web/wrangler.jsonc` and handled by the worker's `scheduled` handler:

| Cron (UTC) | Pipeline | Work |
|---|---|---|
| `0 * * * *` | ingest | fetch news APIs/RSS for active topics → clean text → R2 snapshot → dedupe → embed |
| `2 * * * *` | cluster | group recent embeddings into durable story events and calculate coverage splits |
| `5 * * * *` | analyze | validate and persist new article framing/source-quality analyses from R2 evidence |
| `8 * * * *` | brief | generate and same-day upsert an evidence-linked situation briefing and deltas |

Clustering runs before analysis so new articles can receive peer context. Briefings
then use recent article evidence plus durable event context and prior deltas.
The three intelligence crons sit inside the same few minutes as the top-of-hour
ingest. Neon suspends after about five idle minutes, so spacing them further
apart was keeping the database awake between jobs.

Staging does not run the hourly intelligence crons. Its ingest trigger fires
three times a day (`0 8 * * *`, `0 14 * * *`, `0 20 * * *`) against its own
secrets and database. `/api/cron/intelligence` remains available for a manual run.

Ingest keeps curated publisher RSS/Atom as the baseline and can add the
configured News API `/v2/everything` discovery lane when `NEWS_API_KEY` exists.
Each topic's feed source may provide ordered fallback URLs; non-feed `200`
responses are recorded as failures so fallback sources are attempted. A News
API outage therefore does not suppress publisher coverage, while its failure
is visible in the per-topic counters when that optional lane is enabled. The
discovery request follows News API `totalResults` through up to three pages by
default (five at most); if a later page fails, earlier results are still
processed and the run records a partial failure. If the configured page cap is
smaller than the available result set, `newsApiResultsTruncated` records the
bounded boundary rather than allowing the omission to look like a clean full
refresh.

`newsApiConfigured` and `newsApiSkipped` expose configured discovery capacity
that is unavailable because the optional key is missing, without making a
healthy RSS-only run fail. A topic with no active RSS source and no enabled
discovery lane fails closed.

Fresh source validators are committed only after the candidate items have
reached a durable outcome. If an article insert or outlet resolution fails,
the source validator is cleared so the next scheduled run replays the source
instead of accepting a `304` for an item that was never stored. If a response
cannot be parsed as a feed, its validators are also cleared so a later `304`
cannot bypass the configured fallback URL.

An article insert that returns no durable row is also treated as an item
failure, clears the fresh validator, and is replayed on the next run rather
than being silently acknowledged.

Article enrichment is also self-healing: rows inserted with a temporary page,
R2, or embedding failure are retried in a bounded recent-article backfill pass,
even when the source feed itself returns `304`. The pass updates the original
row rather than inserting a duplicate and excludes syndication pointers that
already reference a canonical article. Monitor `backfillAttempts`,
`backfilled`, and `backfillFailures` alongside the existing ingest counters.
Fresh embeddings are submitted in batches of at most 32 inputs; a rejected
batch is retried per article so provider validation or payload-size problems do
not discard otherwise usable source coverage. Successful snapshot, content, and
embedding repairs advance the article freshness timestamp, which invalidates a
briefing that was generated before the evidence became complete.
`unknownOutlets` counts newly created outlet records; `unresolvedOutlets` is
kept separate and marks source items that were dropped because no outlet could
be resolved. Article analysis runs with a fixed concurrency of three so a
large evidence window cannot serialize provider latency across the whole
hourly intelligence schedule. A transient failure while resolving or writing
one item is isolated and reported as `itemFailures`, allowing later items in
the same source batch to continue.

```mermaid
flowchart TD
    CRON[Cloudflare cron trigger] --> WH[scheduled handler in news worker]
    WH --> INGEST["ingest hourly :00"]
    WH --> CLUSTER["cluster at :02"]
    WH --> ANALYZE["analyze at :05"]
    WH --> BRIEF["brief at :08"]

    INGEST --> SRC[("News APIs · RSS feeds")]
    INGEST --> R2[("R2 snapshot bucket")]
    INGEST --> DB[(Neon Postgres + pgvector)]
    CLUSTER --> DB
    ANALYZE --> DB
    BRIEF --> DB
    DB -. live article reads .-> APP["topic page request path"]
```

Pipeline failure semantics: the ingest stage is idempotent and re-running it
dedupes articles. Feed, snapshot, and embedding failures are returned as
partial/failed results and written to the ingest-run audit table. Cluster
refreshes reuse matching events and only update durable memberships after a
successful grouping pass. Analysis failures are retained as failed versioned
rows for retry, while a briefing failure leaves the last successful same-day
briefing untouched. Every downstream topic/stage execution also writes an
`intelligence_runs` row with counters and bounded errors; a stale `running`
row identifies an interrupted execution. Provider attempts are additionally
recorded in `intelligence_attempts`, including retry backoff and terminal
failure details. The OpenAI analysis and briefing clients retry transient
timeouts, rate limits, and 5xx responses up to three bounded attempts by
default. Failure to write any audit row is logged but does not take down the
source or provider stage.

After emitting the structured cron result, the Worker rethrows configuration
or fully failed topic/stage errors so the scheduler records the invocation as
failed instead of acknowledging a no-op. Partial runs remain available for
the next cycle and are surfaced through the run ledger and pipeline health
probe.

`/api/health/pipeline?deep=1` is the operational freshness signal. The default
pipeline URL does not open Postgres. The deep probe reads the latest durable
run for each active topic and reports `ok` only when ingest is fresh within 90
minutes and each downstream stage is fresh within three hours. It also reports
the transport/cache state of every configured RSS/Atom or News API collection
lane (`ok`, `failed`, `stale`, or `missing`) without returning raw error text.
A recent `running` row is reported as running; an old one is reported as
interrupted. A topic with no transport-healthy configured collection lane also
degrades the aggregate result, while one failed source remains non-fatal when
an alternate is healthy. The deep response is cached for 15 minutes and returns
`503` for any degraded or unavailable stage. `/api/health` remains an
unconditional liveness check, and `/api/health/ready` stays shallow unless
`?deep=1` is set.

## Secrets & Configuration

Three distinct layers — never mix them:

1. **Wrangler vars** (non-secret, per-env, in `wrangler.jsonc`): `NEXT_PUBLIC_APP_URL`, `SENTRY_ENVIRONMENT`, `LOG_LEVEL`.
2. **Worker bindings / secrets**: `HYPERDRIVE` (Wrangler binding to `news-hyperdrive`) supplies the Worker DB URL. Optional fallback secret `DATABASE_URL`, plus `OPENAI_API_KEY`, `CRON_SECRET`, optional `NEWS_API_KEY`, and optional `SENTRY_DSN` via `wrangler secret put`. Never commit secrets. Local seeds/migrations still use `DATABASE_URL` in `.env`.
3. **Local `.env`** (git-ignored, see `.env.example`): mirrors the same names for `pnpm dev`; docker compose injects its own values.

Rotation runbook: create the new secret with `wrangler secret put` → deploy (vars are encrypted per-version) → verify via Sentry/logs → revoke old value at the provider.

## Local Parity Stack

The compose file runs two services:

- **db** — `pgvector/pgvector:pg17` with healthcheck; volume-persisted.
- **web** — the same multi-stage Dockerfile used for self-hosted testing; waits for db health.

```mermaid
flowchart LR
    subgraph host[docker compose network]
        WEB["web container<br/>node:22-alpine<br/>Next.js server :3000"]
        PG["db container<br/>pgvector/pgvector:pg17 :5432"]
        VOL[(named volume<br/>db-data)]
    end
    B["Dockerfile<br/>multi-stage build"] -->|builds| WEB
    DEV[Developer browser] -->|localhost:3000| WEB
    WEB -->|postgresql://news:...@db:5432/news| PG
    PG --- VOL
```

Note: the Dockerfile intentionally keeps full workspace `node_modules` rather than standalone output — production runs on Workers; the image exists for parity tests where the Node server must behave identically (middleware, ISR, service-worker headers).

## Windows note

OpenNext bundling is not fully supported on native Windows ("Access denied" errors copying pnpm symlinked dirs into `.open-next`). Use WSL for `pnpm build:cf` if it fails locally; CI always builds on Ubuntu.

## Runbooks

- **Bad deploy**: dashboards → Workers → news → Deployments → rollback, or `pnpm --filter @news/web exec wrangler rollback`.
- **Migration incident**: Neon console → branch prod → restore point before migration; fix forward with a new migration when possible.
- **Cron storm** (pipeline hammering upstream): set `triggers.crons` to `[]` in the relevant env and redeploy — triggers update instantly without a code change.
- **Cost spike**: Workers dashboard → observability tab → identify hot routes; analysis pipeline cost is bounded by canonical-article count (see [architecture.md](./architecture.md#cost-control)).
