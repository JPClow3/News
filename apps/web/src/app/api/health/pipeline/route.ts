import { NextResponse } from "next/server";
import { getDb } from "@/lib/server/db";
import { isDeepHealthProbe } from "@/lib/server/health-probe";
import { readThroughJson } from "@/lib/server/read-cache";
import { getRuntimeBindings } from "@/lib/server/runtime-env";
import { readPipelineHealth, type PipelineHealth } from "@/lib/server/pipeline-health";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store, max-age=0" };
/** Longer than Neon's 5-minute suspend timeout, so a polling monitor cannot keep compute up. */
const PIPELINE_CACHE_SECONDS = 15 * 60;

/**
 * Operational pipeline probe.
 *
 * The default response does not open Postgres. Monitors that need ledger
 * freshness call `?deep=1`. That result is cached at the edge so a tight
 * poll still lets Neon scale to zero between cache fills.
 */
export async function GET(request: Request) {
  const { DATABASE_URL } = getRuntimeBindings();
  if (!DATABASE_URL) {
    return NextResponse.json(
      { status: "not_ready", service: "news", probe: "shallow", checks: { database: "not_configured", pipeline: "unknown" } },
      { status: 503, headers: noStore },
    );
  }

  if (!isDeepHealthProbe(request)) {
    return NextResponse.json(
      {
        status: "not_probed",
        service: "news",
        probe: "shallow",
        checks: { database: "configured", pipeline: "not_probed" },
        deep: "/api/health/pipeline?deep=1",
      },
      { status: 200, headers: noStore },
    );
  }

  const db = getDb(DATABASE_URL);
  if (!db) {
    return NextResponse.json(
      { status: "not_ready", service: "news", probe: "deep", checks: { database: "unavailable", pipeline: "unknown" } },
      { status: 503, headers: noStore },
    );
  }

  try {
    const health = await readThroughJson<PipelineHealth>(
      "health:pipeline",
      PIPELINE_CACHE_SECONDS,
      () => readPipelineHealth(db),
    );
    return NextResponse.json(
      {
        status: health.status,
        service: "news",
        probe: "deep",
        generatedAt: health.generatedAt,
        checks: { database: "ok", pipeline: health.status },
        topics: health.topics,
      },
      {
        status: health.status === "ok" ? 200 : 503,
        headers: { "Cache-Control": `public, max-age=${PIPELINE_CACHE_SECONDS}` },
      },
    );
  } catch {
    return NextResponse.json(
      { status: "not_ready", service: "news", probe: "deep", checks: { database: "ok", pipeline: "schema_unavailable" } },
      { status: 503, headers: noStore },
    );
  }
}
