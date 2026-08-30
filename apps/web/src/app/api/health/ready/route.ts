import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/server/db";
import { getRuntimeBindings } from "@/lib/server/runtime-env";

export const dynamic = "force-dynamic";

/** Readiness probe: unlike /api/health, this verifies the database dependency. */
export async function GET() {
  const { DATABASE_URL } = getRuntimeBindings();
  if (!DATABASE_URL) {
    return NextResponse.json(
      {
        status: "not_ready",
        service: "news",
        checks: { database: "not_configured" },
      },
      { status: 503, headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }

  const db = getDb(DATABASE_URL);
  if (!db) {
    return NextResponse.json(
      {
        status: "not_ready",
        service: "news",
        checks: { database: "unavailable" },
      },
      { status: 503, headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }

  try {
    await db.execute(sql`select 1`);
    return NextResponse.json(
      {
        status: "ready",
        service: "news",
        checks: { database: "ok" },
      },
      { status: 200, headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  } catch {
    return NextResponse.json(
      {
        status: "not_ready",
        service: "news",
        checks: { database: "error" },
      },
      { status: 503, headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }
}
