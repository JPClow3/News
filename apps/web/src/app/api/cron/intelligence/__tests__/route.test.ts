import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { runIntelligence, runtime } = vi.hoisted(() => ({
  runIntelligence: vi.fn(async () => [{
    stage: "brief" as "brief" | "cluster",
    topicSlug: "russia-ukraine-war",
    status: "ok" as const,
    processed: 1,
    succeeded: 1,
    failed: 0,
    skipped: 0,
    errors: [],
    durationMs: 10,
  }]),
  runtime: {} as { CRON_SECRET?: string; DATABASE_URL?: string; OPENAI_API_KEY?: string; LLM_MODEL?: string },
}));

vi.mock("@/lib/server/intelligence", () => ({ runIntelligence }));
vi.mock("@/lib/server/runtime-env", () => ({ getRuntimeBindings: () => runtime }));

import { GET } from "../route";

describe("/api/cron/intelligence", () => {
  const originalNodeEnv = process.env.NODE_ENV;

  beforeEach(() => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "test";
    for (const key of Object.keys(runtime)) delete runtime[key as keyof typeof runtime];
    runIntelligence.mockClear();
  });

  afterEach(() => {
    const env = process.env as Record<string, string | undefined>;
    if (originalNodeEnv) env.NODE_ENV = originalNodeEnv;
    else delete env.NODE_ENV;
  });

  it("dispatches the requested stage and topic", async () => {
    const response = await GET(new Request("http://localhost/api/cron/intelligence?stage=brief&topic=ai-regulation"));
    expect(response.status).toBe(200);
    expect(runIntelligence).toHaveBeenCalledWith(expect.any(Object), "brief", "ai-regulation");
  });

  it("rejects an unknown stage before dispatch", async () => {
    const response = await GET(new Request("http://localhost/api/cron/intelligence?stage=unknown"));
    expect(response.status).toBe(400);
    expect(runIntelligence).not.toHaveBeenCalled();
  });

  it("dispatches clustering without requiring a provider in the route", async () => {
    runIntelligence.mockResolvedValueOnce([{
      stage: "cluster",
      topicSlug: "ai-regulation",
      status: "ok",
      processed: 2,
      succeeded: 1,
      failed: 0,
      skipped: 0,
      errors: [],
      durationMs: 10,
    }]);
    const response = await GET(new Request("http://localhost/api/cron/intelligence?stage=cluster&topic=ai-regulation"));
    expect(response.status).toBe(200);
    expect(runIntelligence).toHaveBeenCalledWith(expect.any(Object), "cluster", "ai-regulation");
  });

  it("fails closed without a production cron secret", async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    const response = await GET(new Request("http://localhost/api/cron/intelligence"));
    expect(response.status).toBe(503);
    expect(runIntelligence).not.toHaveBeenCalled();
  });
});
