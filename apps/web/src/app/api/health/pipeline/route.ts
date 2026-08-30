import { NextResponse } from "next/server";
import { getDb } from "@/lib/server/db";
import { getRuntimeBindings } from "@/lib/server/runtime-env";
import { readPipelineHealth } from "@/lib/server/pipeline-health";

export const dynamic = "force-dynamic";

/** Operational probe for source and digestion freshness, backed by run ledgers. */
export async function GET() {
  const { DATABASE_URL } = getRuntimeBindings();
  if (!DATABASE_URL) {
    return NextResponse.json(
      { status: "not_ready", service: "news", checks: { database: "not_configured", pipeline: "unknown" } },
      { status: 503, headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }

  const db = getDb(DATABASE_URL);
  if (!db) {
    return NextResponse.json(
      { status: "not_ready", service: "news", checks: { database: "unavailable", pipeline: "unknown" } },
      { status: 503, headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }

  try {
    const health = await readPipelineHealth(db);
    return NextResponse.json(
      {
        status: health.status,
        service: "news",
        generatedAt: health.generatedAt,
        checks: { database: "ok", pipeline: health.status },
        topics: health.topics,
      },
      {
        status: health.status === "ok" ? 200 : 503,
        headers: { "Cache-Control": "no-store, max-age=0" },
      },
    );
  } catch {
    return NextResponse.json(
      { status: "not_ready", service: "news", checks: { database: "ok", pipeline: "schema_unavailable" } },
      { status: 503, headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }
}
