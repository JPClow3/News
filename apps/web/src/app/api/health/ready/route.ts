import { NextResponse } from "next/server";
import { getDb } from "@/lib/server/db";
import { probeDatabaseReadiness } from "@/lib/server/database-readiness";
import { isDeepHealthProbe } from "@/lib/server/health-probe";
import { getRuntimeBindings } from "@/lib/server/runtime-env";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store, max-age=0" };

type ReadyChecks = {
  database: "configured" | "not_configured" | "unavailable" | "ok" | "error";
  schema: "not_probed" | "not_configured" | "unavailable" | "ok" | "error" | "unknown";
  snapshots: "ok" | "not_configured";
  intelligence: "ok" | "optional_not_configured";
  discovery: "ok" | "optional_not_configured";
};

function bindingChecks(runtime: ReturnType<typeof getRuntimeBindings>): ReadyChecks {
  return {
    database: runtime.DATABASE_URL ? "configured" : "not_configured",
    schema: "not_probed",
    snapshots: runtime.SNAPSHOT_BUCKET ? "ok" : "not_configured",
    intelligence: runtime.OPENAI_API_KEY?.trim() ? "ok" : "optional_not_configured",
    discovery: runtime.NEWS_API_KEY?.trim() ? "ok" : "optional_not_configured",
  };
}

/**
 * Readiness probe.
 *
 * The default response only checks that the Worker has a database connection
 * string and the snapshot bucket. It does not open a Postgres connection.
 * `?deep=1` runs the live database and schema probe for an operator who
 * explicitly needs it.
 */
export async function GET(request: Request) {
  const runtime = getRuntimeBindings();
  const checks = bindingChecks(runtime);
  const snapshots = checks.snapshots;
  const intelligence = checks.intelligence;
  const discovery = checks.discovery;

  if (!runtime.DATABASE_URL) {
    return NextResponse.json(
      { status: "not_ready", service: "news", probe: "shallow", checks },
      { status: 503, headers: noStore },
    );
  }

  if (!isDeepHealthProbe(request)) {
    const ready = checks.snapshots === "ok";
    return NextResponse.json(
      {
        status: ready ? "ready" : "not_ready",
        service: "news",
        probe: "shallow",
        checks,
      },
      { status: ready ? 200 : 503, headers: noStore },
    );
  }

  const db = getDb(runtime.DATABASE_URL);
  if (!db) {
    return NextResponse.json(
      {
        status: "not_ready",
        service: "news",
        probe: "deep",
        checks: { database: "unavailable", schema: "unavailable", snapshots, intelligence, discovery },
      },
      { status: 503, headers: noStore },
    );
  }

  const readiness = await probeDatabaseReadiness(db);
  const deepChecks = {
    database: readiness.database,
    schema: readiness.schema,
    snapshots,
    intelligence,
    discovery,
  };
  if (readiness.database !== "ok" || readiness.schema !== "ok" || !runtime.SNAPSHOT_BUCKET) {
    return NextResponse.json(
      { status: "not_ready", service: "news", probe: "deep", checks: deepChecks },
      { status: 503, headers: noStore },
    );
  }
  return NextResponse.json(
    { status: "ready", service: "news", probe: "deep", checks: deepChecks },
    { status: 200, headers: noStore },
  );
}
