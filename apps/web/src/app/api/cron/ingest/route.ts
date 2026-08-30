import { NextResponse } from "next/server";
import { runIngest, type WorkerBindings } from "@/lib/server/ingest";
import { getRuntimeBindings } from "@/lib/server/runtime-env";

export const runtime = "nodejs";

/**
 * Cron-triggered ingest entry point.
 *
 * Cloudflare Cron Triggers can call this URL directly (set the route as
 * the cron's HTTP target in `wrangler.jsonc`) or you can point an external
 * scheduler at `/api/cron/ingest?topic=<slug>`. The handler dispatches to
 * `@news/ingestion` using the bindings exposed via the OpenNext
 * request context (DATABASE_URL, OPENAI_API_KEY, NEWS_API_KEY, SNAPSHOT_BUCKET).
 *
 * Auth: every deployed request must include `Authorization: Bearer <secret>`
 * or `X-Cron-Secret: <secret>`. Only local development/tests may omit it.
 */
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
    const auth = request.headers.get("authorization") ?? "";
    const headerSecret = request.headers.get("x-cron-secret") ?? "";
    const ok =
      auth === `Bearer ${expected}` || headerSecret === expected;
    if (!ok) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
  }

  // Pull bindings from the OpenNext request context when available; fall
  // back to process.env so the same code runs under `next dev` and on
  // Cloudflare Workers.
  const bindings: WorkerBindings = {
    DATABASE_URL: runtime.DATABASE_URL,
    OPENAI_API_KEY: runtime.OPENAI_API_KEY,
    NEWS_API_KEY: runtime.NEWS_API_KEY,
    CRON_SECRET: runtime.CRON_SECRET,
    SNAPSHOT_BUCKET: runtime.SNAPSHOT_BUCKET as WorkerBindings["SNAPSHOT_BUCKET"],
    ALLOW_IN_MEMORY_SNAPSHOT: localFallbacksAllowed,
    ALLOW_STUB_EMBEDDER: localFallbacksAllowed,
  };

  const startedAt = Date.now();
  const topicSlug = new URL(request.url).searchParams.get("topic")?.trim() || undefined;
  try {
    const results = await runIngest(bindings, topicSlug);
    const status = results.some((result) => result.status === "failed")
      ? "failed"
      : results.some((result) => result.status === "partial")
        ? "partial"
        : "ok";
    return NextResponse.json(
      {
        ok: status === "ok",
        status,
        durationMs: Date.now() - startedAt,
        results,
      },
      {
        status: status === "failed" ? 500 : status === "partial" ? 207 : 200,
        headers: { "Cache-Control": "no-store, max-age=0" },
      },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const code = err instanceof Error && "code" in err
      ? (err as Error & { code?: string }).code
      : undefined;
    return NextResponse.json(
      { ok: false, error: message, code, durationMs: Date.now() - startedAt },
      {
        status: code === "TOPIC_NOT_FOUND" ? 404 : code?.endsWith("_MISSING") ? 503 : 500,
        headers: { "Cache-Control": "no-store, max-age=0" },
      },
    );
  }
}

export const GET = handle;
export const POST = handle;
