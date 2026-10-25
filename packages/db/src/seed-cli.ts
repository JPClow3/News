#!/usr/bin/env node
/**
 * Seed the Neon database with the canonical outlet list and seed topics.
 *
 *   pnpm --filter @news/db seed
 *
 * Reads DATABASE_URL from the environment (or .env at the workspace root).
 * Idempotent: re-running updates baseline ratings to the latest values
 * in `seed.ts`.
 */
import { config as loadEnv } from "dotenv";
import { createDb, seedDatabase } from "./index";

async function main() {
  loadEnv({ path: ".env" });
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is not set. Set it in .env or the environment.");
    process.exit(1);
  }

  const db = createDb(url);
  try {
    const result = await seedDatabase(db);
    console.log(
      `Seeded ${result.outlets} outlets and ${result.topics} topics.`,
    );
  } finally {
    await db.$client.end({ timeout: 5 });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
