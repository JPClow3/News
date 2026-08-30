import { afterEach, describe, expect, it, vi } from "vitest";

const { getDb } = vi.hoisted(() => ({ getDb: vi.fn() }));
const { readPipelineHealth } = vi.hoisted(() => ({ readPipelineHealth: vi.fn() }));
const { runtime } = vi.hoisted(() => ({ runtime: {} as Record<string, unknown> }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/server/db", () => ({ getDb }));
vi.mock("@/lib/server/runtime-env", () => ({ getRuntimeBindings: () => runtime }));
vi.mock("@/lib/server/pipeline-health", () => ({ readPipelineHealth }));

import { GET } from "../route";

describe("/api/health/pipeline", () => {
  afterEach(() => {
    for (const key of Object.keys(runtime)) delete runtime[key];
    getDb.mockReset();
    readPipelineHealth.mockReset();
  });

  it("fails closed when the database is not configured", async () => {
    const response = await GET();
    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({
      status: "not_ready",
      checks: { database: "not_configured", pipeline: "unknown" },
    });
  });

  it("returns healthy per-topic pipeline state", async () => {
    runtime.DATABASE_URL = "postgresql://example.test/news";
    getDb.mockReturnValue({});
    readPipelineHealth.mockResolvedValue({
      status: "ok",
      generatedAt: "2026-08-30T12:00:00.000Z",
      topics: [{
        topicSlug: "ai-regulation",
        ingest: { status: "ok", lastRunStatus: "ok", startedAt: "2026-08-30T11:50:00.000Z", finishedAt: "2026-08-30T11:51:00.000Z", metrics: { fetched: 4 }, errorCount: 0 },
        intelligence: {
          cluster: { status: "ok", lastRunStatus: "ok", startedAt: "2026-08-30T11:00:00.000Z", finishedAt: "2026-08-30T11:01:00.000Z", metrics: {}, errorCount: 0 },
          analyze: { status: "ok", lastRunStatus: "ok", startedAt: "2026-08-30T11:10:00.000Z", finishedAt: "2026-08-30T11:11:00.000Z", metrics: {}, errorCount: 0 },
          brief: { status: "ok", lastRunStatus: "ok", startedAt: "2026-08-30T11:30:00.000Z", finishedAt: "2026-08-30T11:31:00.000Z", metrics: {}, errorCount: 0 },
        },
      }],
    });

    const response = await GET();
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ status: "ok", checks: { database: "ok", pipeline: "ok" }, topics: [{ topicSlug: "ai-regulation" }] });
    expect(readPipelineHealth).toHaveBeenCalledWith(expect.any(Object));
  });

  it("returns 503 for degraded or unavailable pipeline state", async () => {
    runtime.DATABASE_URL = "postgresql://example.test/news";
    getDb.mockReturnValue({});
    readPipelineHealth.mockResolvedValue({ status: "degraded", generatedAt: "2026-08-30T12:00:00.000Z", topics: [] });
    await expect(GET()).resolves.toHaveProperty("status", 503);

    readPipelineHealth.mockRejectedValueOnce(new Error("missing migration"));
    const response = await GET();
    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({ checks: { database: "ok", pipeline: "schema_unavailable" } });
  });
});
