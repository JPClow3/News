import { sql } from "drizzle-orm";

export const REQUIRED_TABLES = ["topics", "articles", "feed_cache", "briefings"] as const;

type SchemaProbeResult = {
  rows?: Array<{ table_name?: unknown }>;
};

export type DatabaseReadiness = {
  database: "ok" | "error";
  schema: "ok" | "unavailable" | "error" | "unknown";
};

type SqlExecutor = {
  execute(query: ReturnType<typeof sql>): Promise<unknown>;
};

export function hasRequiredSchema(result: unknown): boolean {
  const rows = (result as SchemaProbeResult).rows ?? [];
  const tables = new Set(
    rows
      .map((row) => typeof row.table_name === "string" ? row.table_name : null)
      .filter((name): name is string => Boolean(name)),
  );
  return REQUIRED_TABLES.every((table) => tables.has(table));
}

/** Probe the database and the minimum schema required for durable collection. */
export async function probeDatabaseReadiness(db: SqlExecutor): Promise<DatabaseReadiness> {
  try {
    await db.execute(sql`select 1`);
  } catch {
    return { database: "error", schema: "unknown" };
  }

  try {
    const schemaProbe = await db.execute(sql`
      select table_name
      from information_schema.tables
      where table_schema = 'public'
        and table_name in ('topics', 'articles', 'feed_cache', 'briefings')
    `);
    return {
      database: "ok",
      schema: hasRequiredSchema(schemaProbe) ? "ok" : "unavailable",
    };
  } catch {
    return { database: "ok", schema: "error" };
  }
}
