import { NextResponse } from "next/server";
import { getDb } from "@/lib/server/db";
import { probeDatabaseReadiness } from "@/lib/server/database-readiness";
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
  const discovery = runtime.NEWS_API_KEY?.trim()
    ? "ok"
    : "optional_not_configured";
  if (!DATABASE_URL) {
    return NextResponse.json(
      {
        status: "not_ready",
        service: "news",
        checks: { database: "not_configured", schema: "not_configured", snapshots, intelligence, discovery },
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
        checks: { database: "unavailable", schema: "unavailable", snapshots, intelligence, discovery },
      },
      { status: 503, headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }

  const readiness = await probeDatabaseReadiness(db);
  if (readiness.database !== "ok") {
    return NextResponse.json(
      {
        status: "not_ready",
        service: "news",
        checks: { database: readiness.database, schema: readiness.schema, snapshots, intelligence, discovery },
      },
      { status: 503, headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }

  if (readiness.schema !== "ok") {
    return NextResponse.json(
      {
        status: "not_ready",
        service: "news",
        checks: { database: readiness.database, schema: readiness.schema, snapshots, intelligence, discovery },
      },
      { status: 503, headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }

  if (!runtime.SNAPSHOT_BUCKET) {
    return NextResponse.json(
      {
        status: "not_ready",
        service: "news",
        checks: { database: "ok", schema: "ok", snapshots, intelligence, discovery },
      },
      { status: 503, headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }
  return NextResponse.json(
    {
      status: "ready",
      service: "news",
      checks: { database: "ok", schema: "ok", snapshots, intelligence, discovery },
    },
    { status: 200, headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
