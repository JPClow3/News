# @news/web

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
│   │   ├── api/health/        # Edge healthcheck endpoint (/api/health)
│   │   ├── globals.css        # Tailwind CSS styles
│   │   ├── layout.tsx         # Root HTML layout and metadata
│   │   ├── manifest.ts        # PWA Web App Manifest
│   │   ├── page.tsx           # Topic Intelligence dashboard view
│   │   └── sw.ts              # Serwist service worker source
│   ├── components/            # UI components and analysis sheets
│   │   ├── analysis-sheet.tsx # 4-panel article bias analysis drawer
│   │   ├── coverage-bar.tsx   # L/C/R visual distribution meter
│   │   ├── deltas-list.tsx    # Directional change cards
│   │   ├── events-table.tsx   # Major clustered developments table
│   │   └── topic-hero.tsx     # Topic summary banner
│   └── lib/                   # Utility helpers and mock data
├── wrangler.jsonc             # Cloudflare Workers configuration
├── open-next.config.ts        # OpenNext adapter options
└── package.json
```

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
