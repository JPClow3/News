# Infrastructure

> Deep-dive into every moving part of Signal Ledger: Cloudflare Workers runtime, Neon Postgres, R2 storage, networking, caching, scaling, failure modes, and disaster recovery. Step-by-step deployment runbooks live in [deployment.md](./deployment.md); operational workflows live in [devops.md](./devops.md).

## Bird's-Eye View

```mermaid
flowchart TB
    USER["📱 User (PWA)"] -->|"HTTPS"| EDGE

    subgraph CF["Cloudflare global network"]
        direction TB
        EDGE["TLS termination<br/>DDoS shield · WAF"] --> WORKER
        WORKER["news-web Worker<br/>OpenNext server + assets"]
        CRON["⏰ Cron triggers"]
        CRON --> WORKER
        WORKER --> ASSETS[("Static assets<br/>SSR cache")]
        WORKER --> R2[("R2: SNAPSHOT_BUCKET")]
        WORKER --> HD["Hyperdrive<br/>news-hyperdrive"]
        HD --> NEON[("Neon Postgres<br/>+ pgvector")]
        DO[Queues / DO<br/>future] -.optional.-> WORKER
    end

    NEON <-.->|replication| S3DELTA[("Neon storage layer")]
    LLM["LLM provider API"]:::ext
    NEWS["News APIs · RSS feeds"]:::ext
    WORKER -->|"pipeline fetches"| NEWS
    WORKER -->|"analysis calls"| LLM

    classDef ext stroke-dasharray: 5 5
```

Request path is read-only and precomputed — the Worker serves topic pages from data already written by pipelines; no LLM call ever sits between a user tap and rendered HTML.

## Cloudflare Workers Runtime

The Next.js app is adapted by `@opennextjs/cloudflare` (`open-next.config.ts`):

- **Entry**: `.open-next/worker.js` — an `export default { fetch, scheduled, queue }` handler wrapping the Next.js server.
- **Assets**: static files served from the Workers Assets store; `ASSETS` binding for internal reads.
- **Cron**: `scheduled()` dispatches on `event.cron`, routing each trigger to its pipeline stage.

```mermaid
flowchart LR
    subgraph worker["Worker isolate (workerd V8)"]
        FETCH["fetch() handler"] --> RSC["Next.js RSC renderer"]
        RSC --> ROUTES["App Router routes"]
        subgraph api["/api/* route handlers"]
            H1[topics]
            H2[briefings]
            H3[admin]
        end
        ROUTES --- api
        SCHED["scheduled() handler"] --> DISPATCH{"event.cron"}
        DISPATCH -->|hourly :00| ING[ingest]
        DISPATCH -->|hourly :02| CLU[cluster]
        DISPATCH -->|hourly :05| ANA[analyze]
        DISPATCH -->|hourly :08| BRI[brief]
    end
    ING --> DB1[(Neon)]
    CLU --> DB1
    ANA --> DB1
    BRI --> DB1
```

### Why not Pages?

Workers with assets is the successor to Pages: one deployable, cron triggers, gradual rollouts, and wrangler-managed config. The architecture doc's "Pages/Workers" note resolves in favor of a single Worker.

## Neon Postgres + pgvector

Serverless Postgres reached from Workers through Cloudflare Hyperdrive (`HYPERDRIVE` binding → config `news-hyperdrive`) using the `postgres.js` TCP driver. Hyperdrive keeps warm connections to Neon's direct (non-pooler) host; the Worker creates a short-lived client per request from `env.HYPERDRIVE.connectionString`. Local seeds, Drizzle migrations, and Docker smoke checks still use `DATABASE_URL` directly. Neon scale-to-zero keeps idle branches cheap.

```mermaid
flowchart LR
    subgraph neon["Neon project"]
        PROD[main branch<br/>production data] 
        STG[staging branch<br/>copy-on-write clone of main]
        FEAT[feature branches<br/>short-lived clones]
    end
    WK1["news Worker<br/>(prod)"] -->|HYPERDRIVE TCP| HD[news-hyperdrive]
    WK2["news-staging Worker"] -->|HYPERDRIVE TCP| HD
    HD -->|direct host| PROD
    MIG["pnpm db:generate / db:push<br/>(CI or local)"] -->|targets DATABASE_URL| STG
    MIG -->|after staging soak| PROD

    PROD --- SCHEMA["tables:<br/>topics · events · articles<br/>analyses · briefings · deltas<br/>ingest_runs · intelligence_runs<br/>outlets · embeddings(vector 1536)"]
```

**Branching workflow**: create feature branch → `db:push` against it → run pipelines against it via a temporary worker env → merge migrations to staging branch → soak in staging → apply to `main`. Copy-on-write makes each clone instant and near-free; stale branches are deleted weekly.

**pgvector specifics**: HNSW index on `article_embeddings.embedding`; clustering reads a bounded `(topic_id, published_at >= now() - interval '48 hours')` candidate window before deterministic grouping.

## Cloudflare R2

One bucket per environment, bound as `SNAPSHOT_BUCKET`:

| Env | Bucket | Contents |
|---|---|---|
| prod | `news-snapshots` | canonical raw article snapshots |
| staging | `news-snapshots-staging` | same shape, synthetic/real mix |
| local/dev | `news-snapshots-preview` | used by `wrangler dev` |

Key layout: `{topic_id}/{yyyy-mm-dd}/{article_id}.html.gz`. Snapshots exist so analyses are auditable and re-runnable when prompts improve — re-analysis never re-fetches from outlets.

```mermaid
flowchart LR
    ART["ingest stage"] -->|"PUT gzipped snapshot"| R2B[("R2 news-snapshots")]
    ART -->|"INSERT articles row<br/>(r2_key, canonical_of)"| PG[(Neon)]
    PG -->|"re-analysis job<br/>reads r2_key"| RE["analyze stage"]
    RE -->|"GET snapshot"| R2B
    RE -->|"UPSERT analyses<br/>(model_id, prompt_version)"| PG
```

R2 egress is free; access happens exclusively through the binding inside the Worker — no public buckets, no signed URLs needed at this stage. If article images need serving later, a custom domain + public-dev-mode bucket or signed URLs can be added without schema changes.

## Networking & Security Perimeter

```mermaid
flowchart LR
    U["User"] --> DNS["DNS (Cloudflare)"]
    DNS --> TLS["Edge TLS 1.3"]
    TLS --> WAF["WAF managed rules"]
    WAF --> RT["Rate limiting<br/>(per-IP, login/admin routes)"]
    RT --> W["Worker news-web"]
    W -->|"binding (private)"| R2P[("R2")]
    W -->|"outbound HTTPS<br/>+ Neon pooled endpoint"| N[("Neon")]
    W -->|"outbound HTTPS"| EXT["RSS/APIs/LLM"]
    ADMIN["Admin routes"] --> AUTHN["Neon Auth session check"]
    AUTHN --> W
```

Hardening defaults:

- All secrets via Workers secrets; `vars` limited to non-sensitive config.
- Outbound fetches restricted to allow-listed hosts in pipeline code (news APIs, RSS hosts, LLM provider).
- robots.txt compliance and per-outlet rate budgets enforced in ingestion code, not infrastructure.
- Admin/cluster-correction routes gated by Neon Auth sessions (Phase 2+).

## Caching Layers

```mermaid
flowchart TD
    REQ[Topic page request] --> CDN{"Cloudflare cache"}
    CDN -->|"static assets"| HIT1[(Asset store)]
    CDN -->|"HTML/RSC"| OCN["OpenNext incremental cache<br/>(default: do-not-cache per-request)"]
    OCN -->|"ISR revalidate"| R2CACHE[("Optional R2 incremental cache<br/>shared across isolates")]
    OCN --> MISS["Render from DB"]
    MISS --> NEONQ[(Neon query)]
    SW[PWA service worker<br/>Serwist runtime caching] -.offline briefing cache.-> CLIENT[Browser]

    style SW fill:#eef,stroke:#88f
```

Today the app ships the default OpenNext cache (no cross-isolate ISR state). When briefings move to ISR, enable the R2 incremental cache in `open-next.config.ts` — the binding and bucket are already documented in this file's R2 section and the code comment in `open-next.config.ts`.

## Scaling Model

| Dimension | Mechanism | Ceiling before change |
|---|---|---|
| Request load | Workers auto-scale per-isolate | none practical |
| Ingest volume | topics × sources budget; serial fetch per topic | ~50 topics × 20 sources @10min cadence |
| Vector search | HNSW + 48h window filter | low millions of vectors |
| Analysis throughput | once-per-canonical-article rule plus prompt/peer-context re-analysis; hourly sweeps | LLM spend, not compute |
| DB connections | Neon serverless driver (HTTP) | no pool exhaustion possible |
| Briefing freshness | significance-triggered refresh throttle | n/a |

The deliberate design: queues/Durable Objects stay out until a single cron-driven worker demonstrably cannot keep up (architecture doc's scaling notes). Signals that would force the change: ingest runs exceeding their 30s CPU budget, cluster lag > 24h, or analysis backlog growing monotonically.

## Failure Modes & Recovery

```mermaid
flowchart TD
    subgraph failures["Failure scenarios"]
        F1["Neon outage"]
        F2["LLM provider down"]
        F3["Bad deploy"]
        F4["Migration regression"]
        F5["R2 incident"]
        F6["Upstream feed blocks us"]
    end
    F1 --> R1["Pages serve cached/static;<br/>pipelines fail loudly to Sentry;<br/>Neon restores from PITR"]
    F2 --> R2["Analyses marked pending;<br/>next sweep retries;<br/>provider failover key if persistent"]
    F3 --> R3["wrangler rollback<br/>(instant version repoint)"]
    F4 --> R4["Neon branch restore point<br/>before migration; fix forward"]
    F5 --> R5["Snapshots re-fetchable;<br/>analyses remain source-of-truth"]
    F6 --> R6["Per-outlet budgets back off;<br/>etag caching reduces hits"]
```

Recovery objectives: deploys roll back in seconds (version repoint); database recovers via Neon point-in-time restore (retention set on the project); R2 durability is 11 nines — snapshots lost only if both primary and replica region fail simultaneously.

## Disaster Recovery

- **What must survive**: Neon data (topics through analyses), R2 snapshots, prompt/model versions recorded in rows.
- **Backups**: Neon PITR is primary; optional nightly logical dump to a dedicated R2 bucket for belt-and-braces (cron job, Phase 5 cost-dashboards work).
- **Restore drill**: quarterly, restore `staging` from prod backup, run pipelines, compare row counts and a sample briefing hash.

## Cost Envelope

| Item | Model | Rough driver |
|---|---|---|
| Workers | request + CPU-time | user traffic (cheap; pipelines bounded) |
| R2 | storage GB-month + ops | snapshot count × avg size |
| Neon | compute hours + storage | branch hours, vector storage |
| LLM | tokens | canonical articles × sweep frequency |

Cost control lives mostly in product logic: analysis runs once per canonical article except for prompt/peer-context upgrades, embeddings are batched, and briefing regeneration can be throttled by significance heuristics ([architecture.md](./architecture.md)).

## Observability

Sentry spans app routes and pipeline stages; every pipeline run logs counters (fetched/deduped/clustered/analyzed/briefed). Workers observability (`head_sampling_rate: 1`) captures `console` output for all invocations — the first place to look when a cron silently underperforms. Alert rules (Phase 5): Sentry alert on new issue groups in production environment; Neon metrics on storage growth anomalies.
