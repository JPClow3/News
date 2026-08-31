# @news/db — Signal Ledger data layer

> Drizzle ORM schema, Neon PostgreSQL HTTP client, and pgvector HNSW vector index definitions.

## Overview

`@news/db` defines the complete relational and vector database model for the platform. It uses Drizzle ORM configured for edge environments using `@neondatabase/serverless` over HTTPS.

## Database Entities

- `users`: Authenticated user subjects (Neon Auth)
- `follows`: Composite relation linking users to topics
- `topics`: Active and paused tracking topics (`slug`, `displayName`, `query`)
- `outlets`: News publications with historical bias baselines and explicit provenance lanes (`sourceKind`, `baselineLean`, `baselineConfidence`)
- `articles`: Normalized ingested news articles with scraped excerpts and R2 snapshot pointers (`excerpt`, `snapshotKey`); canonical URLs are unique per topic so shared reports are available to every matching digestion
- `feedCache`: Conditional-request metadata for RSS/Atom feeds (`ETag`, `Last-Modified`, and last outcome)
- `ingestRuns`: Durable per-topic run status, counters, and bounded error details (including interrupted `running` rows)
- `intelligenceRuns`: Durable per-topic cluster/analyze/brief lifecycle, model provenance, counters, and bounded errors
- `intelligenceAttempts`: Durable provider HTTP/network outcomes, retry backoff, timing, and article linkage for analysis requests
- `articleEmbeddings`: 1536-dimensional embedding vectors with HNSW cosine distance indexing (`hnsw` / `vector_cosine_ops`)
- `analyses`: Versioned multi-dimensional LLM assessments (`framingScore`, `panels`, `framingProse`, `comparisonProse`)
- `events`: Clustered developments with calculated political coverage splits (`coverageLeft`, `coverageCenter`, `coverageRight`)
- `eventArticles`: Cluster membership linking events to articles with similarity scores
- `briefings`: Daily synthesized situation briefings per topic (`briefingDate`, `situationMd`)
- `deltas`: Directional day-over-day changes (`up`, `down`, `flat`, `new`) linked to evidence source IDs

## Usage

```typescript
import { createDb, topics, briefings, articles } from "@news/db";

const db = createDb(process.env.DATABASE_URL!);

// Query topic overview
const topic = await db.query.topics.findFirst({
  where: (t, { eq }) => eq(t.slug, "russia-ukraine-war"),
  with: {
    briefings: true,
    articles: true,
  },
});
```

## Schema Management

```bash
# Push schema changes to the active DATABASE_URL
pnpm --filter @news/db push

# Apply committed migrations to the active DATABASE_URL
pnpm --filter @news/db migrate

# Generate migration files
pnpm --filter @news/db generate
```
