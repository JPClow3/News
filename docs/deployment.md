# Deployment Guide

> Definitive operational guide for deploying the Signal Ledger platform across **Cloudflare Workers (Edge Serverless)** and **Docker / Self-Hosted (Containerized)** environments.

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Target Environments](#target-environments)
3. [Cloudflare Workers Deployment (Primary Production)](#cloudflare-workers-deployment-primary-production)
   - [Prerequisites](#prerequisites)
   - [Cloudflare R2 Bucket Provisioning](#cloudflare-r2-bucket-provisioning)
   - [Secret Management](#secret-management)
   - [Building OpenNext Worker Bundle](#building-opennext-worker-bundle)
   - [Manual Deployment](#manual-deployment)
   - [Automated Deployment via GitHub Actions](#automated-deployment-via-github-actions)
   - [Canary Releases & Instant Rollbacks](#canary-releases--instant-rollbacks)
   - [Custom Domains & Routing](#custom-domains--routing)
4. [Docker & Containerized Deployment (Self-Hosted Parity)](#docker--containerized-deployment-self-hosted-parity)
   - [Dockerfile Architecture](#dockerfile-architecture)
   - [Docker Compose Stack](#docker-compose-stack)
   - [Production Self-Hosting with Reverse Proxy (Caddy / Nginx)](#production-self-hosting-with-reverse-proxy-caddy--nginx)
   - [Healthcheck & Liveness Monitoring](#healthcheck--liveness-monitoring)
5. [Database Setup: Neon PostgreSQL + pgvector](#database-setup-neon-postgresql--pgvector)
   - [Database Provisioning & Configuration](#database-provisioning--configuration)
   - [Running Drizzle Migrations](#running-drizzle-migrations)
   - [Branching & Promotion Workflow](#branching--promotion-workflow)
   - [Backup & Disaster Recovery](#backup--disaster-recovery)
6. [Cron Pipelines & Background Execution](#cron-pipelines--background-execution)
7. [Observability & Monitoring](#observability--monitoring)
8. [Troubleshooting & Runbooks](#troubleshooting--runbooks)

---

## Architecture Overview

```mermaid
flowchart TD
    subgraph Clients["Clients"]
        PWA["📱 PWA / Browser Clients"]
    end

    subgraph Cloudflare["Cloudflare Global Network (Production)"]
        CF_EDGE["Edge Network · DDoS & WAF"]
        WORKER["Worker: news<br/>(OpenNext + Next.js Server)"]
        ASSETS["Cloudflare Assets Store<br/>(Static CSS, JS, Images)"]
        R2["Cloudflare R2: news-snapshots<br/>(Raw HTML/Gzip Archive)"]
        CRON["Cloudflare Cron Triggers<br/>(Ingest + cluster + intelligence)"]

        CF_EDGE --> WORKER
        CF_EDGE --> ASSETS
        CRON --> WORKER
        WORKER --> R2
    end

    subgraph DataPlane["Data Plane"]
        NEON[("Neon PostgreSQL + pgvector<br/>(Serverless HTTP / HNSW Index)")]
        LLM["🤖 OpenAI API<br/>(embeddings + validated analysis/briefing JSON)"]
        FEEDS["📰 News Feeds & RSS APIs"]
    end

    subgraph SelfHosted["Docker Parity / Self-Hosted Stack"]
        DOCKER_WEB["news-web Container<br/>(Node.js 22 Alpine)"]
        DOCKER_DB[("news-db Container<br/>(pgvector/pgvector:pg17)")]
        DOCKER_VOL[("Persistent Named Volume<br/>news-db-data")]

        DOCKER_WEB --> DOCKER_DB
        DOCKER_DB --- DOCKER_VOL
    end

    PWA -->|"HTTPS"| CF_EDGE
    PWA -.->|"Local / Parity"| DOCKER_WEB
    WORKER -->|"TCP via Hyperdrive (postgres.js)"| NEON
    WORKER -->|"Outbound Fetch"| LLM
    WORKER -->|"Outbound Fetch"| FEEDS
    DOCKER_WEB -->|"TCP (Drizzle ORM)"| DOCKER_DB
```

---

## Target Environments

| Environment | Hosting Target | Worker Name / Container | Database Target | R2 Bucket | Cron Schedule |
|---|---|---|---|---|---|
| **Development** | Local Workerd / Miniflare | `wrangler dev` | Local Docker DB / Neon dev branch | `news-snapshots-preview` | Manual triggers |
| **Staging** | Cloudflare Workers | `news-staging` | Neon `staging` branch | `news-snapshots-staging` | Ingest only, three times a day (`0 8 * * *`, `0 14 * * *`, `0 20 * * *` UTC). Intelligence is manual. |
| **Production** | Cloudflare Workers | `news` | Neon `main` branch | `news-snapshots` | Ingest (`*/30 * * * *`) + cluster (`:02`) + analyze (`:05`) + brief (`:08`) hourly |
| **Self-Hosted** | Docker / Compose | `news-web` (`:3000`) | `news-db` (`:5432`) | Local S3 or Neon | Cron container / systemd timer |

---

## Cloudflare Workers Deployment (Primary Production)

The web application runs on Cloudflare Workers via `@opennextjs/cloudflare`, transforming Next.js Server Components, Edge Route Handlers, and static assets into an edge bundle.

### Prerequisites

1. **Node.js**: `v22+` (managed via `.nvmrc`)
2. **Package Manager**: `pnpm v11+`
3. **Cloudflare Account**: with Workers Paid plan (recommended for CPU execution allowance during pipeline runs) and R2 enabled.
4. **Wrangler CLI**: authenticated via `pnpm --filter @news/web exec wrangler login` or `CLOUDFLARE_API_TOKEN`.

### Cloudflare R2 Bucket Provisioning

Provision R2 buckets for article snapshot archives:

```bash
# 1. Preview / Development bucket
pnpm --filter @news/web exec wrangler r2 bucket create news-snapshots-preview

# 2. Staging bucket
pnpm --filter @news/web exec wrangler r2 bucket create news-snapshots-staging

# 3. Production bucket
pnpm --filter @news/web exec wrangler r2 bucket create news-snapshots
```

Verify buckets in your Cloudflare dashboard under **R2 Object Storage**.

### Secret Management

Non-secret variables reside in `apps/web/wrangler.jsonc`. Secrets must **never** be checked into Git and are injected directly into Cloudflare's encrypted key-value store:

Workers reach Neon through the `HYPERDRIVE` binding (`news-hyperdrive`, id `70ad4a7daf1f4ba6bf6c3aa0b79a20e0`) declared in both `apps/web/wrangler.jsonc` and the root `wrangler.jsonc`. Runtime code prefers `env.HYPERDRIVE.connectionString` and only falls back to a `DATABASE_URL` secret. Seeds, migrations, and Docker smoke checks still need `DATABASE_URL` locally.

```bash
# ── Staging Secrets
# DATABASE_URL is optional once Hyperdrive is bound; keep it only as a fallback.
# pnpm --filter @news/web exec wrangler secret put DATABASE_URL --env staging

pnpm --filter @news/web exec wrangler secret put SENTRY_DSN --env staging
pnpm --filter @news/web exec wrangler secret put OPENAI_API_KEY --env staging
pnpm --filter @news/web exec wrangler secret put NEWS_API_KEY --env staging # optional broad discovery
pnpm --filter @news/web exec wrangler secret put CRON_SECRET --env staging

# ── Production Secrets
# pnpm --filter @news/web exec wrangler secret put DATABASE_URL

pnpm --filter @news/web exec wrangler secret put SENTRY_DSN
pnpm --filter @news/web exec wrangler secret put OPENAI_API_KEY
pnpm --filter @news/web exec wrangler secret put NEWS_API_KEY # optional broad discovery
pnpm --filter @news/web exec wrangler secret put CRON_SECRET
```

### Building OpenNext Worker Bundle

Building converts the Next.js compilation into `.open-next/worker.js` and `.open-next/assets`:

```bash
# Build from repository root
pnpm build:cf

# Preview locally in Cloudflare workerd runtime
pnpm preview:cf
```

> [!NOTE]
> On Windows native PowerShell, symlink resolution in OpenNext can occasionally encounter file locking. If running into symlink errors locally, run `pnpm preview:cf` inside WSL 2 or let GitHub Actions build the release artifact in Ubuntu.

### Manual Deployment

Deploy directly from your terminal:

```bash
# Deploy to Staging
pnpm deploy:staging

# Deploy to Production
pnpm deploy:prod
```

### Cloudflare Workers Builds

If the Worker is deployed through Cloudflare's repository-connected Builds
instead of GitHub Actions, configure the commands from the repository root as:

| Setting | Command |
|---|---|
| Build command | `pnpm build:cf` |
| Deploy command | `pnpm deploy:worker` |

The generic `pnpm run build` only creates the Next.js build and does not create
`.open-next/worker.js`. The deploy command uses the app-local Wrangler and
`--autoconfig=false` so Wrangler uploads that already-built OpenNext bundle
without attempting framework autodetection.

The root `wrangler.jsonc` also defines `pnpm build:cf` as Wrangler's custom
build fallback. This keeps a previously configured `npx wrangler deploy`
command from uploading a stale or incomplete `.open-next/` directory while
the Workers Builds settings are being updated.

### Automated Deployment via GitHub Actions

The repository includes [`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml):

- **Staging Deployment**: Triggered automatically on every push/merge to `main`.
- **Production Deployment**: Triggered when a semantic version tag (e.g. `v1.0.0`) is pushed, or manually triggered via **Workflow Dispatch** with environment selection.
- Both deployment paths fail closed if the public liveness or database/R2 readiness check is not successful. Production also runs the same checks after promotion; a failed post-promotion check enters the rollback step.

#### Required GitHub Secrets

Set these in **Repository Settings → Secrets and variables → Actions**:

| Secret Name | Description | Required Permissions |
|---|---|---|
| `CLOUDFLARE_API_TOKEN` | API Token created in Cloudflare Dashboard | `Workers Scripts: Edit`, `Workers KV: Edit`, `Workers R2 Storage: Edit`, `Account Settings: Read` |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare 32-character Account ID | Found on the Workers overview sidebar |

### Canary Releases & Instant Rollbacks

Production deployments leverage Cloudflare Workers Versioning:

1. **Upload Version**: `pnpm --filter @news/web upload:cf` uploads code without routing traffic.
2. **Gradual Traffic Shift**: `wrangler versions deploy` shifts 10% of traffic to the new version to monitor latency and Sentry errors.
3. **Promotion**: `pnpm deploy:prod` promotes traffic to 100%.
4. **Instant Rollback**: If health checks or metrics degrade, execute:
   ```bash
   pnpm --filter @news/web exec wrangler rollback
   ```
   Traffic immediately points back to the previous stable version without re-building.

### Custom Domains & Routing

To bind your custom apex or subdomain (e.g. `news.example.com`):

1. Go to **Cloudflare Dashboard → Workers & Pages → news → Settings → Domains & Routes**.
2. Click **Add Custom Domain** and enter `news.example.com`.
3. Cloudflare automatically generates SSL certificates and provisions DNS routing.

---

## Docker & Containerized Deployment (Self-Hosted Parity)

For self-hosting, on-premise deployments, or local development with full database vector parity, use the container stack.

### Dockerfile Architecture

The multi-stage [`Dockerfile`](../Dockerfile) optimizes build caching and runtime size:

- **Stage 1 (`build`)**: Node 22 Alpine + Corepack + pnpm. Installs isolated workspace lockfile dependencies, copies monorepo sources, and executes `pnpm --filter @news/web build`.
- **Stage 2 (`runner`)**: Minimal hardened Node 22 Alpine runtime. Runs under non-root user `node`, exposes port `3000`, includes `HEALTHCHECK` probe at `/api/health`.

Build the image locally:

```bash
docker build -t news-web:latest .
```

### Docker Compose Stack

The stack is defined in [`docker-compose.yml`](../docker-compose.yml) and includes:

- `news-db`: PostgreSQL 17 with `pgvector` pre-installed (`pgvector/pgvector:pg17`), configured with automated healthchecks.
- `news-web`: Next.js web service waiting for database readiness.

#### Starting the stack:

```bash
# Start all services in background
docker compose up -d

# Follow logs in real time
docker compose logs -f web

# Verify container status and health
docker compose ps
```

#### Stopping the stack:

```bash
# Stop containers (preserves database data)
docker compose down

# Stop and purge database volume (clean reset)
docker compose down -v
```

### Production Self-Hosting with Reverse Proxy (Caddy / Nginx)

When deploying on a Linux VPS (Ubuntu / Debian), put `news-web` behind a reverse proxy like Caddy for automated Let's Encrypt TLS:

#### `Caddyfile` Example:
```caddy
news.yourdomain.com {
    reverse_proxy localhost:3000
    encode zstd gzip

    header {
        Strict-Transport-Security "max-age=31536000; includeSubDomains; preload"
        X-Content-Type-Options "nosniff"
        X-Frame-Options "DENY"
        Referrer-Policy "strict-origin-when-cross-origin"
    }
}
```

### Healthcheck & Liveness Monitoring

The container exposes a lightweight, edge-compatible health check endpoint at `/api/health`:

```bash
curl -I http://localhost:3000/api/health
```

Response:
```json
{
  "status": "ok",
  "service": "news",
  "timestamp": "2026-08-26T14:35:00.000Z",
  "uptimeSeconds": 1420
}
```

Docker Compose and container orchestrators (Kubernetes, AWS ECS, Nomad, Coolify) use this endpoint to detect unrecoverable panics and restart unhealthy workers automatically.

Use `/api/health/ready` for traffic admission. The default response returns
`503` until a database connection string and the `SNAPSHOT_BUCKET` binding are
configured, and it does not open a Postgres connection. Add `?deep=1` when an
operator needs the live database and schema probe. The response also exposes
whether optional OpenAI intelligence enrichment is configured.

---

## Database Setup: Neon PostgreSQL + pgvector

### Database Provisioning & Configuration

1. Create a project on [Neon](https://neon.tech).
2. Ensure the `vector` extension is installed. Run in SQL Editor:
   ```sql
   CREATE EXTENSION IF NOT EXISTS vector;
   ```
3. Copy the pooled connection string:
   `postgresql://[user]:[password]@[endpoint].neon.tech/[dbname]?sslmode=require`

### Running Drizzle Migrations

Apply schema definitions from [`packages/db/src/schema.ts`](../packages/db/src/schema.ts):

```bash
# Apply the committed migration history to the target database
DATABASE_URL="your-connection-string" pnpm db:migrate

# Generate a new migration locally after changing the schema
DATABASE_URL="your-connection-string" pnpm db:generate

# Direct schema push is for disposable development branches only
DATABASE_URL="your-connection-string" pnpm db:push
```

### Branching & Promotion Workflow

```mermaid
gitGraph
   commit id: "Init schema"
   branch staging
   checkout staging
   commit id: "Test migration on staging branch"
   checkout main
   merge staging id: "Promote to prod main branch"
   branch feat/embeddings-v2
   checkout feat/embeddings-v2
   commit id: "Vector dimension bump test"
   checkout staging
   merge feat/embeddings-v2 id: "Staging soak"
```

1. **Feature Branching**: Create a temporary Neon branch `feat-x` from `staging`.
2. **Schema Test**: Run `pnpm db:migrate` against `feat-x`.
3. **Merge to Staging**: Apply the committed migration to the `staging` branch and run pipelines for 24h.
4. **Promote to Production**: Apply the same committed migration to Neon `main` before deploying the Worker.

### Backup & Disaster Recovery

- **Neon Point-in-Time-Restore (PITR)**: Enables rolling back database state to any second within the retention window (7–30 days).
- **Logical Dumps**: Nightly logical backups can be exported via `pg_dump`:
  ```bash
  pg_dump -d "$DATABASE_URL" -Fc -f "news-backup-$(date +%Y%m%d).dump"
  ```

---

## Cron Pipelines & Background Execution

Cron triggers configured in `apps/web/wrangler.jsonc`:

| Trigger Schedule | Stage | Description | Failure Handling |
|---|---|---|---|
| `0 * * * *` | **Ingest** | Scrapes active topic RSS/APIs → R2 snapshots → dedupe → optional vector embeddings | Retries on next tick; a blocked article page is logged and skipped. Source evidence is retained even when optional enrichment is unavailable |
| `2 * * * *` | **Cluster** | pgvector-backed cosine-similarity grouping in a 48h sliding window with durable event memberships | Failed clusters remain visible until the next successful refresh; stage outcome is recorded in `intelligence_runs` |
| `5 * * * *` | **Analyze** | LLM scoring and source-quality panels from R2 evidence | Failed analyses are retained as versioned audit rows; stage and provider attempts are recorded in `intelligence_runs` / `intelligence_attempts` |
| `8 * * * *` | **Brief** | Evidence-linked situation summary and delta calculations | Failed generation leaves the last successful briefing untouched; stage and provider attempts are recorded in `intelligence_runs` / `intelligence_attempts` |

Production places cluster, analyze, and brief a few minutes after the hourly ingest so they share one Neon wake. Neon suspends after about five idle minutes. A 30-minute ingest fired again after that idle window and kept compute up; ingest is hourly. Staging (`news-staging`) does not run those hourly jobs. It ingests at 08:00, 14:00, and 20:00 UTC only. Do not deploy `news-staging` as part of a production cost change.

---

`/api/health/pipeline?deep=1` is the external monitor. The default URL does not
open Postgres. The deep probe returns a per-topic summary of ingest and
intelligence freshness from the durable run ledgers, plus transport/cache
status for every configured RSS/Atom or News API collection lane, and caches
that response for 15 minutes. Source entries are classified as `ok`, `failed`,
`stale`, or `missing`, and raw cached error text is not exposed. The deep
response is `503` when a pipeline stage is missing, stale, interrupted,
partial, or failed. Poll it no more often than that cache window.
`/api/health/ready` is the collection readiness probe; its `intelligence` and
`discovery` checks are informational because curated extraction can continue
without the optional OpenAI or News API keys.

## Observability & Monitoring

### Sentry Error Tracking

1. Create a Next.js project on [Sentry](https://sentry.io).
2. Set `SENTRY_DSN` in your environment variables and Worker secrets.
3. Errors in Server Components, API routes, Service Workers, and Cron handlers are captured with full stack traces and context breadcrumbs.

### Real-Time Worker Logs

Stream live production execution logs directly to your shell:

```bash
# Stream production logs
pnpm --filter @news/web exec wrangler tail

# Stream staging logs
pnpm --filter @news/web exec wrangler tail --env staging
```

---

## Troubleshooting & Runbooks

### 1. Worker Deployment Fails: "Bundle Size Exceeded"

- Verify that heavy dependencies (e.g. native libraries) are not bundled in edge routes.
- Ensure `transpilePackages` in `next.config.ts` includes monorepo packages `@news/core` and `@news/db`.

### 2. Database Connection Fails on Cloudflare Workers

- Confirm the `HYPERDRIVE` binding is present for both `news` and `news-staging` and points at config `70ad4a7daf1f4ba6bf6c3aa0b79a20e0`.
- Workers use `postgres.js` over Hyperdrive (`createDb(env.HYPERDRIVE.connectionString)`). Do not cache the client at isolate scope.
- For local `wrangler dev`, set `localConnectionString` or `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE`. Seeds/migrations still need `DATABASE_URL`.

### 3. OpenNext Build Fails on Windows

- Run `pnpm build:cf` inside **WSL 2 (Ubuntu)** or let GitHub Actions build during CI.

### 4. Incident Runbook: Production Outage Rollback

```bash
# Step 1: Immediately revert Worker traffic to previous stable version
pnpm --filter @news/web exec wrangler rollback

# Step 2: Check Sentry for error group root cause
# Step 3: If database corruption occurred, perform Neon PITR restore from console
```
