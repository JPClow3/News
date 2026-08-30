import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/server/db";
import { getRuntimeBindings } from "@/lib/server/runtime-env";

export const dynamic = "force-dynamic";

/**
 * Readiness probe: verifies the dependencies required for durable collection.
 * Provider intelligence is reported separately because extractive evidence
 * collection remains useful while optional embedding/LLM enrichment is down.
 */
export async function GET() {
  const runtime = getRuntimeBindings();
  const { DATABASE_URL } = runtime;
  const snapshots = runtime.SNAPSHOT_BUCKET ? "ok" : "not_configured";
  const intelligence = runtime.OPENAI_API_KEY?.trim()
    ? "ok"
    : "optional_not_configured";
  if (!DATABASE_URL) {
    return NextResponse.json(
      {
        status: "not_ready",
        service: "news",
        checks: { database: "not_configured", snapshots, intelligence },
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
        checks: { database: "unavailable", snapshots, intelligence },
      },
      { status: 503, headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }

  try {
    await db.execute(sql`select 1`);
    if (!runtime.SNAPSHOT_BUCKET) {
      return NextResponse.json(
        {
          status: "not_ready",
          service: "news",
          checks: { database: "ok", snapshots, intelligence },
        },
        { status: 503, headers: { "Cache-Control": "no-store, max-age=0" } },
      );
    }
    return NextResponse.json(
      {
        status: "ready",
        service: "news",
        checks: { database: "ok", snapshots, intelligence },
      },
      { status: 200, headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  } catch {
    return NextResponse.json(
      {
        status: "not_ready",
        service: "news",
        checks: { database: "error", snapshots, intelligence },
      },
      { status: 503, headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }
}
