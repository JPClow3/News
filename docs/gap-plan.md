# Signal Ledger gap plan

This is the executable gap list for the current repository. The product and
architecture documents describe the intended end state; this file records the
smaller tasks that can be completed and verified independently.

## Completed in this pass

| Task | Evidence | Result |
|---|---|---|
| Use real database articles on topic pages | `apps/web/src/lib/server/topic-view.ts` and `apps/web/src/lib/server/db.ts` | When `DATABASE_URL` is available, RSC topic pages load recent articles and outlet baselines from Postgres. The page explicitly says when a briefing or analysis has not been generated yet. |
| Stop unknown topic URLs falling through to Russia | `getExactTopicBySlug()` and `/topic/[slug]` | Unknown mock slugs return 404; database-backed slugs remain dynamically routable. |
| Read Worker secrets from the correct runtime boundary | `runtime-env.ts`, cron route, and auth tests | `CRON_SECRET`, `DATABASE_URL`, and `OPENAI_API_KEY` can come from Cloudflare bindings as well as local `process.env`. |
| Add a truthful readiness check | `/api/health/ready` and route tests | Liveness stays cheap at `/api/health`; readiness returns 503 until a database probe succeeds. |
| Avoid scheduled no-ops | both Wrangler configs and `cf-worker.ts` | Only the implemented ingest cron is declared. Cluster, analyze, and brief are no longer presented as successful scheduled work. |
| Make the ingest path observable and cache-friendly | `packages/ingestion`, `packages/db`, and the scheduled handler | Feed `ETag`/`Last-Modified` validators persist across runs, scrape excerpts reach live topic pages, unknown domains can be created without a false bias baseline, and structured counters expose feed/snapshot/embedding failures. |
| Add safe pipeline contracts | `packages/clustering`, `packages/analysis`, and `packages/briefing` | Deterministic clustering, validated analysis payloads, and briefing/delta evidence membership are covered by unit tests. These contracts do not fabricate provider output. |

## Next achievable tasks

### P0 — make ingestion production-safe

- The conditional feed cache, production R2 requirement, and structured ingest
  metrics are implemented above. Keep the acceptance tests when changing the
  fetcher or scheduled handler.

### P1 — complete the intelligence pipeline workers

- Wire `@news/clustering` to the Postgres/HNSW adapter and event upserts.
- Add the provider adapter, retry records, and analyses upserts around
  `@news/analysis`; no unvalidated LLM payload may reach the database.
- Add the generation worker and same-day upsert around `@news/briefing`.
- The live loader already reads briefings, deltas, events, memberships, and
  latest successful analyses; it reports pending stages when those rows do not
  exist.

### Remaining product/platform work

- Persist follows and user identity through Neon Auth; replace local-only
  follows/saved articles with authenticated server mutations.
- Add a DB-backed CI smoke fixture for `/api/health/ready` and a seeded live
  topic; the browser suite already covers liveness, unknown topics, and the
  local demo fallback.

## Explicit residuals

The request path now reads persisted briefings, deltas, event memberships, and
validated analyses when those pipeline rows exist. It still reports a pending
state when the pipeline has not generated them. Authenticated follow
mutations, full provider-backed LLM pipeline workers, and production secret
provisioning are operational follow-ups: the code fails closed and does not
present local drafts or partial ingest results as production intelligence.
