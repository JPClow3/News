import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "./schema";
import { SEED_OUTLETS, SEED_TOPICS, type SeedOutlet } from "./seed";

export type Database = ReturnType<typeof createDb>;

/** Hyperdrive connection strings use `<config-id>.hyperdrive.local`. */
export function isHyperdriveConnectionString(connectionString: string): boolean {
  return /hyperdrive\.local/i.test(connectionString);
}

/**
 * Driver options for a connection string.
 *
 * Hyperdrive only caches postgres.js queries that use prepared statements.
 * `prepare: false` also makes postgres.js ask the server for parameter types
 * before every query, which keeps Neon awake and is unreliable on Hyperdrive's
 * pooler. `fetch_types: false` skips the per-connection `pg_type` lookup.
 * Direct Postgres (local, pooler, seeds) keeps `prepare: false`.
 */
export function postgresJsOptions(connectionString: string): {
  max: number;
  prepare: boolean;
  fetch_types?: boolean;
} {
  if (isHyperdriveConnectionString(connectionString)) {
    return { max: 5, prepare: true, fetch_types: false };
  }
  return { max: 5, prepare: false };
}

/**
 * Create a Drizzle client over postgres.js (TCP).
 *
 * On Cloudflare Workers, pass `env.HYPERDRIVE.connectionString`. Hyperdrive
 * owns the connection pool, so callers should create a client per request
 * (or per scheduled invocation) rather than caching one at isolate scope.
 *
 * Local tooling (seeds, drizzle-kit, Docker smoke) continues to pass
 * `DATABASE_URL` directly.
 */
export function createDb(connectionString: string) {
  const client = postgres(connectionString, postgresJsOptions(connectionString));
  return drizzle(client, { schema });
}

export * from "./schema";
export { SEED_OUTLETS, SEED_TOPICS, type SeedOutlet } from "./seed";

/**
 * Idempotent seed: upserts the canonical outlet list and seed topics.
 * Safe to run repeatedly; existing rows are updated to current baseline values
 * so re-running after an AllSides refresh picks up new ratings.
 */
export async function seedDatabase(db: Database) {
  for (const outlet of SEED_OUTLETS) {
    await db
      .insert(schema.outlets)
      .values({
        name: outlet.name,
        domain: outlet.domain,
        sourceKind: outlet.sourceKind ?? "publisher",
        baselineLean: outlet.baselineLean,
        baselineSource: outlet.baselineSource,
        baselineConfidence: outlet.baselineConfidence,
      })
      .onConflictDoUpdate({
        target: schema.outlets.domain,
        set: {
          name: outlet.name,
          sourceKind: outlet.sourceKind ?? "publisher",
          baselineLean: outlet.baselineLean,
          baselineSource: outlet.baselineSource,
          baselineConfidence: outlet.baselineConfidence,
        },
      });
  }

  for (const topic of SEED_TOPICS) {
    await db
      .insert(schema.topics)
      .values({
        slug: topic.slug,
        displayName: topic.displayName,
        icon: topic.icon,
        query: topic.query as unknown as Record<string, unknown>,
      })
      .onConflictDoUpdate({
        target: schema.topics.slug,
        set: {
          displayName: topic.displayName,
          icon: topic.icon,
          query: topic.query as unknown as Record<string, unknown>,
        },
      });
  }

  return {
    outlets: SEED_OUTLETS.length,
    topics: SEED_TOPICS.length,
  };
}
