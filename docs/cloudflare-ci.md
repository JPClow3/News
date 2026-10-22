# Cloudflare CI/CD

The news Workers Builds production trigger tracks main, builds the OpenNext artifact once with pnpm build:cf, then runs lint, typecheck and tests. Deployment uses pnpm deploy:worker (the app Wrangler config with --autoconfig=false), avoiding the root config custom build running OpenNext a second time. GitHub CI is pull-request/manual only and the staging/production deployment workflow is manual emergency fallback. news-staging is not automatically rebuilt for every production commit. The source-health audit remains independent.

Configured on 2026-10-22. Cloudflare settings live outside Git. Rollback: restore the prior build settings and re-enable push triggers in the retained GitHub workflow. Never run both automatic deployment owners at the same time.
