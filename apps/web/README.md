# @news/web — Signal Ledger web app

> Next.js 15 Progressive Web Application (PWA) deployed to Cloudflare Workers via OpenNext.

## Architecture

- **Framework**: Next.js 15 (App Router, React 19, Server Components)
- **Edge Adapter**: `@opennextjs/cloudflare`
- **PWA / Service Worker**: Serwist (`src/app/sw.ts` generating `public/sw.js`)
- **Styling**: Tailwind CSS v4 + Radix UI + Motion
- **Observability**: Sentry Edge SDK (`src/instrumentation.ts`, `src/lib/sentry.ts`)

## Directory Layout

```
apps/web/
├── src/
│   ├── app/                   # App Router pages and API routes
│   │   ├── api/health/        # Liveness and database readiness endpoints
│   │   ├── globals.css        # Tailwind CSS styles
│   │   ├── layout.tsx         # Root HTML layout and metadata
│   │   ├── manifest.ts        # PWA Web App Manifest
│   │   ├── page.tsx           # Signal Ledger briefing view
│   │   └── sw.ts              # Serwist service worker source
│   ├── components/            # UI components and analysis sheets
│   │   ├── analysis-sheet.tsx # 4-panel article bias analysis drawer
│   │   ├── coverage-bar.tsx   # L/C/R visual distribution meter
│   │   ├── deltas-list.tsx    # Directional change cards
│   │   ├── events-table.tsx   # Major clustered developments table
│   │   └── topic-hero.tsx     # Topic summary banner
│   └── lib/                   # Utility helpers, mock fallback, and server loaders
├── wrangler.jsonc             # Cloudflare Workers configuration
├── open-next.config.ts        # OpenNext adapter options
└── package.json
```

The user-facing product is **Signal Ledger**. See the repository [brand
guidelines](../../docs/brand-guidelines.md) for the approved name, logo assets,
palette, typography, and writing style.

## Commands

```bash
# Start local development server
pnpm dev

# Build standard Next.js output
pnpm build

# Compile OpenNext Cloudflare bundle
pnpm build:cf

# Preview Cloudflare bundle in local workerd
pnpm preview:cf

# Deploy to Cloudflare Workers (Staging)
pnpm deploy:cf --env staging

# Deploy to Cloudflare Workers (Production)
pnpm deploy:cf
```

From the repository root, `pnpm audit:feeds` checks every configured seed
topic feed with bounded retries and the same RSS parser/headers used by the
ingest worker. It exits non-zero when a configured source cannot be parsed.

When a database connection is available (Hyperdrive on Workers, or
`DATABASE_URL` locally), `/` and `/topic/[slug]` load recent articles
and outlet baselines from Postgres during the request. Development and test
runs may use the fixture data in `src/lib/mock-data.ts`; production fails
closed with a live-data-unavailable state when the database is missing. The
Playwright server opts into the fixture mode explicitly with
`NEWS_ALLOW_FIXTURE_FALLBACK=1`. A live topic shows a linked extractive
evidence digest until the provider-backed briefing is available; the hourly
intelligence worker validates and persists analysis and briefing output when
`OPENAI_API_KEY` is configured.

Ingestion uses curated publisher RSS/Atom feeds as its credential-free baseline.
Each source may declare fallback feed URLs, and invalid `200` HTML responses or
valid feeds with no parseable dated items are treated as failures instead of
empty feeds. If `NEWS_API_KEY` is configured,
topic queries also use the optional News API discovery lane; its key is sent in
the `X-Api-Key` header and is never placed in the request URL. Discovery follows
the provider's `totalResults` through a bounded page window and retains earlier
pages when a later page fails, with truncation and partial-result counters in
the ingest run metrics. If embedding enrichment is unavailable, ingest still
persists source evidence and returns a partial run so the extractive digest can
continue to work; later runs can repair the missing vectors.
Ingest metrics distinguish parsed `fetched` items from `selected` items that
survived topic relevance, freshness, and per-source caps.

Health endpoints:

- `/api/health` — cheap liveness check. It never opens Postgres.
- `/api/health/ready` — checks that a database connection string and
  `SNAPSHOT_BUCKET` are configured. It does not connect to Postgres. Add
  `?deep=1` to run the live database and schema probe. `checks.intelligence`
  reports whether optional OpenAI enrichment is configured, and
  `checks.discovery` reports whether optional News API discovery is configured;
  missing optional lanes do not prevent curated RSS evidence capture.
- `/api/health/pipeline` — default response does not open Postgres. `?deep=1`
  returns per-topic ingest/cluster/analyze/brief freshness from the durable run
  ledgers and transport/cache status for each configured RSS/Atom or News API
  collection lane, cached for 15 minutes. The deep response is `503` for
  missing, stale, interrupted, partial, or failed stages.
- `/api/cron/intelligence?stage=cluster|analyze|brief|all` — protected
  intelligence trigger; local development may omit the cron secret. Clustering
  does not require an LLM key, while analyze/brief do. Missing provider
  configuration is recorded as a failed per-topic stage run rather than being
  silently omitted from the pipeline ledger.
