import { afterEach, describe, expect, it, vi } from "vitest";

const { getDb } = vi.hoisted(() => ({ getDb: vi.fn() }));
const { runtime } = vi.hoisted(() => ({ runtime: {} as Record<string, unknown> }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/server/db", () => ({ getDb }));
vi.mock("@/lib/server/runtime-env", () => ({
  getRuntimeBindings: () => runtime,
}));

import { GET } from "../route";

describe("/api/health/ready", () => {
  const schemaRows = ["topics", "articles", "feed_cache", "briefings"].map((table_name) => ({ table_name }));

  afterEach(() => {
    for (const key of Object.keys(runtime)) delete runtime[key];
    getDb.mockReset();
  });

  it("returns 503 when the database is not configured", async () => {
    const res = await GET();

    expect(res.status).toBe(503);
    await expect(res.json()).resolves.toMatchObject({
      status: "not_ready",
      checks: {
        database: "not_configured",
        snapshots: "not_configured",
        intelligence: "optional_not_configured",
        discovery: "optional_not_configured",
      },
    });
    expect(getDb).not.toHaveBeenCalled();
  });

  it("returns 503 when the database is ready but snapshots are not configured", async () => {
    runtime.DATABASE_URL = "postgresql://example.test/news";
    const execute = vi.fn()
      .mockResolvedValueOnce({ rows: [{ 1: 1 }] })
      .mockResolvedValueOnce({ rows: schemaRows });
    getDb.mockReturnValue({ execute });

    const res = await GET();

    expect(res.status).toBe(503);
    await expect(res.json()).resolves.toMatchObject({
      status: "not_ready",
      checks: {
        database: "ok",
        schema: "ok",
        snapshots: "not_configured",
        intelligence: "optional_not_configured",
        discovery: "optional_not_configured",
      },
    });
    expect(execute).toHaveBeenCalledTimes(2);
  });

  it("returns ready after database and snapshots are configured", async () => {
    runtime.DATABASE_URL = "postgresql://example.test/news";
    runtime.NEWS_API_KEY = "news-api-test-key";
    runtime.SNAPSHOT_BUCKET = {};
    const execute = vi.fn()
      .mockResolvedValueOnce({ rows: [{ 1: 1 }] })
      .mockResolvedValueOnce({ rows: schemaRows });
    getDb.mockReturnValue({ execute });

    const res = await GET();

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toMatchObject({
      status: "ready",
      checks: {
        database: "ok",
        schema: "ok",
        snapshots: "ok",
        intelligence: "optional_not_configured",
        discovery: "ok",
      },
    });
    expect(execute).toHaveBeenCalledTimes(2);
  });

  it("returns 503 when the database probe fails", async () => {
    runtime.DATABASE_URL = "postgresql://example.test/news";
    runtime.SNAPSHOT_BUCKET = {};
    getDb.mockReturnValue({ execute: vi.fn().mockRejectedValue(new Error("offline")) });

    const res = await GET();

    expect(res.status).toBe(503);
    await expect(res.json()).resolves.toMatchObject({
      status: "not_ready",
      checks: { database: "error", schema: "unknown", snapshots: "ok", discovery: "optional_not_configured" },
    });
  });

  it("returns 503 when the database is reachable but migrations are missing", async () => {
    runtime.DATABASE_URL = "postgresql://example.test/news";
    runtime.SNAPSHOT_BUCKET = {};
    const execute = vi.fn()
      .mockResolvedValueOnce({ rows: [{ 1: 1 }] })
      .mockResolvedValueOnce({ rows: [{ table_name: "topics" }] });
    getDb.mockReturnValue({ execute });

    const res = await GET();

    expect(res.status).toBe(503);
    await expect(res.json()).resolves.toMatchObject({
      status: "not_ready",
      checks: { database: "ok", schema: "unavailable", snapshots: "ok" },
    });
    expect(execute).toHaveBeenCalledTimes(2);
  });
});
