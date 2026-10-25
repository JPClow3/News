/**
 * Node-only database helper used by local integration checks.
 *
 * Shares the same postgres.js + drizzle driver as the Worker path
 * (`createDb` in `index.ts`), and exposes an explicit `close()` so smoke
 * scripts can shut down the socket pool cleanly.
 */
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "./schema";

export function createNodeDb(connectionString: string) {
  const client = postgres(connectionString, { max: 1, prepare: false });
  return {
    db: drizzle(client, { schema }),
    close: () => client.end({ timeout: 5 }),
  };
}
