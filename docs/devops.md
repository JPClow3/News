# DevOps

> Signal Ledger operational guide: environments, CI/CD, deployments, secrets, cron pipelines, and local Docker parity. Detailed step-by-step deployment procedures live in [deployment.md](./deployment.md); infrastructure internals (bindings, caches, scaling) live in [infrastructure.md](./infrastructure.md).

## Environments

| Environment | Worker name | Trigger | Data | Purpose |
|---|---|---|---|---|
| Local | `wrangler dev` (miniflare) | manual | Neon dev branch or docker compose Postgres | Development, binding parity |
| Preview | `news-staging` | push to `main` | Neon staging branch, `news-snapshots-staging` R2 | Integration testing of the implemented ingest stage |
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
pnpm db:push                # push schema to DATABASE_URL target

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
    CI --> DOCKER["docker job<br/>image build smoke test"]

    CI2 --> GATE["quality-gate job"]
    GATE -->|"main"| STG["deploy-staging<br/>opennextjs-cloudflare deploy -e staging"]
    GATE -->|"v* tag"| PROD["deploy-production<br/>upload version → 10% canary → promote"]

    STG --> OK1{{staging worker}}
    PROD -->|"failure"| RB[rollback]
    PROD --> OK2{{production worker}}
```

### ci.yml — quality gates

Runs on every pull request and push to `main`. Three parallel jobs:

1. **quality** — `pnpm install --frozen-lockfile`, turborepo `build`, then `lint`, `typecheck`, `test`.
2. **e2e** — Playwright chromium with browser cache; uploads `playwright-report/` artifact on failure.
3. **docker** — builds the production image with GHA cache to catch Dockerfile regressions.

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
    CF->>W: new staging deployment (ingest-only crons)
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

Cron triggers are declared in `apps/web/wrangler.jsonc` and handled by the worker's `scheduled` handler. Only ingest is currently scheduled; future stages must not be added until their worker implementation exists:

| Cron (UTC) | Pipeline | Work |
|---|---|---|
| `*/10 * * * *` | ingest | fetch news APIs/RSS for active topics → clean text → R2 snapshot → dedupe → embed |
| — | cluster | Planned; not scheduled until `packages/clustering` exists |
| — | analyze | Planned; not scheduled until `packages/analysis` exists |
| — | brief | Planned; not scheduled until `packages/briefing` exists |

Staging overrides to ingest-only (`*/15 * * * *`) so LLM spend stays on production data flows only.

```mermaid
flowchart TD
    CRON[Cloudflare cron trigger] --> WH[scheduled handler in news worker]
    WH --> INGEST["ingest */10min"]

    INGEST --> SRC[("News APIs · RSS feeds")]
    INGEST --> R2[("R2 snapshot bucket")]
    INGEST --> DB[(Neon Postgres + pgvector)]
    DB -. live article reads .-> APP["topic page request path"]
```

Pipeline failure semantics: the implemented ingest stage is idempotent and
re-running it dedupes articles. Feed, snapshot, and embedding failures are
returned as partial/failed results and written to the ingest-run audit table;
clustering, analysis, and briefing workers remain explicitly unscheduled until
their provider-backed workers exist. Sentry should gain stage-specific counters
as each stage is implemented.

## Secrets & Configuration

Three distinct layers — never mix them:

1. **Wrangler vars** (non-secret, per-env, in `wrangler.jsonc`): `NEXT_PUBLIC_APP_URL`, `SENTRY_ENVIRONMENT`, `LOG_LEVEL`.
2. **Worker secrets** (`wrangler secret put NAME --env staging|production`): `DATABASE_URL`, `OPENAI_API_KEY`, `CRON_SECRET`, and optional `SENTRY_DSN`. Never in git.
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
