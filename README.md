# Signal Ledger

Signal Ledger is a living topic-briefing PWA: follow the story, see what
changed, and keep source context close to every conclusion.

The product identity, language, logo usage, and design tokens are documented
in [`docs/brand-guidelines.md`](docs/brand-guidelines.md).

## Quick start

```bash
pnpm install
pnpm dev
```

The local demo renders mock briefings when `DATABASE_URL` is absent. Set the
variables in [`.env.example`](.env.example) to run against Postgres; seeded
database articles are then loaded by the server-rendered topic pages.

## Checks

```bash
pnpm build
pnpm lint
pnpm typecheck
pnpm test
pnpm e2e
pnpm audit:feeds
```

## Deployment

- The canonical Worker configuration is [`apps/web/wrangler.jsonc`](apps/web/wrangler.jsonc).
- Production uses the existing `news` Worker; staging uses `news-staging`.
  These are infrastructure identifiers for the Signal Ledger deployment.
- `/api/health` is a liveness check and `/api/health/ready` verifies database and
  snapshot-storage readiness.
- Ingestion runs every 30 minutes, with hourly clustering, analysis, and briefing jobs grouped just after the top of the hour. Staging ingests three times a day and does not schedule the hourly jobs. Accounts, richer comparisons, and offline data remain staged in [`docs/gap-plan.md`](docs/gap-plan.md).

More detail is in [`apps/web/README.md`](apps/web/README.md) and [`docs/deployment.md`](docs/deployment.md).
