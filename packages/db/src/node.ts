/**
 * Node-only database driver used by local integration checks.
 *
 * The application driver in `index.ts` uses Neon HTTP for Cloudflare Worker
 * compatibility. A local Postgres service speaks the native protocol, so CI
 * and Docker smoke checks use postgres-js without pulling a Node socket driver
 * into the Worker bundle.
 */
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "./schema";

export function createNodeDb(connectionString: string) {
  const client = postgres(connectionString, { max: 1 });
  return {
    db: drizzle(client, { schema }),
    close: () => client.end({ timeout: 5 }),
  };
}
