import { NextResponse } from "next/server";
import { runIngest } from "@/lib/server/ingest";
import { getCloudflareContext } from "@opennextjs/cloudflare";

export const runtime = "nodejs";

/**
 * Cron-triggered ingest entry point.
 *
 * Cloudflare Cron Triggers can call this URL directly (set the route as
 * the cron's HTTP target in `wrangler.jsonc`) or you can point an external
 * scheduler at `/api/cron/ingest?topic=<slug>`. The handler dispatches to
 * `@news/ingestion` using the bindings exposed via the OpenNext
 * request context (DATABASE_URL, OPENAI_API_KEY, SNAPSHOT_BUCKET).
 *
 * Auth: when `CRON_SECRET` is set, requests must include
 * `Authorization: Bearer <secret>` or `X-Cron-Secret: <secret>`. When the
 * secret is unset, the route is open — convenient for local dev with
 * `wrangler dev` but you should set one in any deployed environment.
 */
async function handle(request: Request): Promise<NextResponse> {
  const expected = process.env.CRON_SECRET;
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
  let bindings: {
    DATABASE_URL?: string;
    OPENAI_API_KEY?: string;
    SNAPSHOT_BUCKET?: R2Bucket;
  } = {
    DATABASE_URL: process.env.DATABASE_URL,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
  };

  try {
    const ctx = getCloudflareContext() as unknown as { env?: Record<string, unknown> };
    const env = ctx?.env;
    if (env) {
      bindings = {
        DATABASE_URL: (env.DATABASE_URL as string | undefined) ?? bindings.DATABASE_URL,
        OPENAI_API_KEY: (env.OPENAI_API_KEY as string | undefined) ?? bindings.OPENAI_API_KEY,
        SNAPSHOT_BUCKET: env.SNAPSHOT_BUCKET as R2Bucket | undefined,
      };
    }
  } catch {
    // getCloudflareContext throws outside an OpenNext request — fall through.
  }

  const startedAt = Date.now();
  try {
    const results = await runIngest(bindings);
    return NextResponse.json(
      {
        ok: true,
        durationMs: Date.now() - startedAt,
        results,
      },
      { status: 200, headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { ok: false, error: message, durationMs: Date.now() - startedAt },
      { status: 500, headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }
}

export const GET = handle;
export const POST = handle;
