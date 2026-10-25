import { getCloudflareContext } from "@opennextjs/cloudflare";

export type RuntimeBindings = {
  DATABASE_URL?: string;
  OPENAI_API_KEY?: string;
  NEWS_API_KEY?: string;
  LLM_MODEL?: string;
  CRON_SECRET?: string;
  SNAPSHOT_BUCKET?: unknown;
};

type HyperdriveBinding = {
  connectionString?: string;
};

/**
 * Prefer Hyperdrive's connection string when the Worker binding is present,
 * then fall back to a DATABASE_URL secret / process env (local tooling).
 */
export function resolveDatabaseUrl(options: {
  hyperdrive?: HyperdriveBinding | null;
  databaseUrl?: string | null;
}): string | undefined {
  const fromHyperdrive = options.hyperdrive?.connectionString?.trim();
  if (fromHyperdrive) return fromHyperdrive;
  const fromSecret = options.databaseUrl?.trim();
  return fromSecret || undefined;
}

/**
 * Resolve secrets and vars from both local Node development and the
 * Cloudflare request context. Worker bindings are not guaranteed to appear in
 * process.env, so server routes must use this boundary when they need them.
 */
export function getRuntimeBindings(): RuntimeBindings {
  const bindings: RuntimeBindings = {
    DATABASE_URL: process.env.DATABASE_URL,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    NEWS_API_KEY: process.env.NEWS_API_KEY,
    LLM_MODEL: process.env.LLM_MODEL,
    CRON_SECRET: process.env.CRON_SECRET,
  };

  try {
    const context = getCloudflareContext() as unknown as {
      env?: Record<string, unknown>;
    };
    const env = context?.env;
    if (!env) return bindings;

    bindings.DATABASE_URL = resolveDatabaseUrl({
      hyperdrive: env.HYPERDRIVE as HyperdriveBinding | undefined,
      databaseUrl:
        (env.DATABASE_URL as string | undefined) ?? bindings.DATABASE_URL,
    });
    bindings.OPENAI_API_KEY =
      (env.OPENAI_API_KEY as string | undefined) ?? bindings.OPENAI_API_KEY;
    bindings.NEWS_API_KEY =
      (env.NEWS_API_KEY as string | undefined) ?? bindings.NEWS_API_KEY;
    bindings.LLM_MODEL =
      (env.LLM_MODEL as string | undefined) ?? bindings.LLM_MODEL;
    bindings.CRON_SECRET =
      (env.CRON_SECRET as string | undefined) ?? bindings.CRON_SECRET;
    bindings.SNAPSHOT_BUCKET = env.SNAPSHOT_BUCKET;
  } catch {
    // Outside a Cloudflare request (for example, next dev or unit tests), the
    // process environment remains the source of truth.
  }

  return bindings;
}
