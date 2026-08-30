import { NextResponse } from "next/server";
import { runIntelligence, type IntelligenceStage, type IntelligenceBindings } from "@/lib/server/intelligence";
import { getRuntimeBindings } from "@/lib/server/runtime-env";

export const runtime = "nodejs";

const stages = new Set<IntelligenceStage>(["cluster", "analyze", "brief", "all"]);

async function handle(request: Request): Promise<NextResponse> {
  const runtime = getRuntimeBindings();
  const expected = runtime.CRON_SECRET;
  const localFallbacksAllowed = process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test";
  if (!expected && !localFallbacksAllowed) {
    return NextResponse.json(
      { ok: false, error: "CRON_SECRET is not configured", code: "CRON_SECRET_MISSING" },
      { status: 503, headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }
  if (expected) {
    const authorization = request.headers.get("authorization") ?? "";
    const headerSecret = request.headers.get("x-cron-secret") ?? "";
    if (authorization !== `Bearer ${expected}` && headerSecret !== expected) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
  }

  const params = new URL(request.url).searchParams;
  const requestedStage = params.get("stage") ?? "brief";
  if (!stages.has(requestedStage as IntelligenceStage)) {
    return NextResponse.json(
      { ok: false, error: "stage must be cluster, analyze, brief, or all" },
      { status: 400, headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }
  const bindings: IntelligenceBindings = {
    DATABASE_URL: runtime.DATABASE_URL,
    OPENAI_API_KEY: runtime.OPENAI_API_KEY,
    LLM_MODEL: runtime.LLM_MODEL,
    SNAPSHOT_BUCKET: runtime.SNAPSHOT_BUCKET,
  };
  const topicSlug = params.get("topic")?.trim() || undefined;
  try {
    const results = await runIntelligence(bindings, requestedStage as IntelligenceStage, topicSlug);
    const status = results.some((result) => result.status === "failed")
      ? "failed"
      : results.some((result) => result.status === "partial")
        ? "partial"
        : "ok";
    return NextResponse.json(
      { ok: status === "ok", status, stage: requestedStage, results },
      {
        status: status === "failed" ? 500 : status === "partial" ? 207 : 200,
        headers: { "Cache-Control": "no-store, max-age=0" },
      },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const code = error instanceof Error && "code" in error
      ? (error as Error & { code?: string }).code
      : undefined;
    return NextResponse.json(
      { ok: false, error: message, code },
      {
        status: code === "TOPIC_NOT_FOUND" ? 404 : code?.endsWith("_MISSING") ? 503 : 500,
        headers: { "Cache-Control": "no-store, max-age=0" },
      },
    );
  }
}

export const GET = handle;
export const POST = handle;
