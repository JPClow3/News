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

When `DATABASE_URL` is configured, `/` and `/topic/[slug]` load recent articles
and outlet baselines from Postgres during the request. Without it, the local
demo intentionally uses the fixture data in `src/lib/mock-data.ts`. The live
article feed currently reports briefing and analysis as pending until the
clustering, analysis, and briefing workers are implemented.

Health endpoints:

- `/api/health` — cheap liveness check.
- `/api/health/ready` — returns `503` until the configured database answers a
  probe.
