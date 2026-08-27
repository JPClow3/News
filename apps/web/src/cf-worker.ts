/**
 * Cloudflare Worker entry that wraps the OpenNext-generated handler and
 * adds a `scheduled()` export for the Ingest cron.
 *
 * To use this entry, point `wrangler.jsonc`'s `main` at this file. Build
 * order is: `pnpm build:cf` (which produces `.open-next/worker.js`),
 * then `wrangler deploy` (which bundles this file together with the
 * OpenNext handler).
 *
 * Pipeline cron semantics:
 *   - every 10 minutes  -> run ingest
 *   - hourly at :17     -> cluster (Phase 2)
 *   - every 4 hours     -> analyze (Phase 3)
 *   - daily 05:00 UTC   -> brief (Phase 4)
 *
 * We dispatch by inspecting `controller.cron` so the same handler covers
 * all four stages once Phase 2-4 land.
 */
/// <reference types="@cloudflare/workers-types" />
import openNextHandler from "../.open-next/worker.js";
import { runIngest } from "./lib/server/ingest";

export type Env = {
  DATABASE_URL?: string;
  OPENAI_API_KEY?: string;
  SNAPSHOT_BUCKET?: R2Bucket;
  LLM_API_KEY?: string;
  ASSETS?: Fetcher;
  WORKER_SELF_REFERENCE?: Fetcher;
};

const worker: ExportedHandler<Env> = {
  async fetch(request, env, ctx) {
    return openNextHandler.fetch(request, env, ctx);
  },

  async scheduled(controller, env, ctx) {
    ctx.waitUntil(
      (async () => {
        try {
          switch (controller.cron) {
            case "*/10 * * * *":
            case "*/15 * * * *": {
              const results = await runIngest({
                DATABASE_URL: env.DATABASE_URL,
                OPENAI_API_KEY: env.OPENAI_API_KEY,
                SNAPSHOT_BUCKET: env.SNAPSHOT_BUCKET,
              });
              console.log("[scheduled] ingest complete", JSON.stringify(results));
              break;
            }
            // Other stages are wired in later phases. Until then, the cron
            // expressions remain declared in wrangler.jsonc but are no-ops
            // so a partial deploy doesn't silently drop work.
            case "17 * * * *":
            case "33 */4 * * *":
            case "0 5 * * *":
              console.log(`[scheduled] stage for cron ${controller.cron} not yet implemented`);
              break;
            default:
              console.warn(`[scheduled] unknown cron expression: ${controller.cron}`);
          }
        } catch (err) {
          console.error("[scheduled] handler failed", err);
        }
      })(),
    );
  },
};

export default worker;
