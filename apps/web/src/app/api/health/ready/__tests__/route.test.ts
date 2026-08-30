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
  afterEach(() => {
    for (const key of Object.keys(runtime)) delete runtime[key];
    getDb.mockReset();
  });

  it("returns 503 when the database is not configured", async () => {
    const res = await GET();

    expect(res.status).toBe(503);
    await expect(res.json()).resolves.toMatchObject({
      status: "not_ready",
      checks: { database: "not_configured" },
    });
    expect(getDb).not.toHaveBeenCalled();
  });

  it("returns ready only after a database probe succeeds", async () => {
    runtime.DATABASE_URL = "postgresql://example.test/news";
    const execute = vi.fn().mockResolvedValue({ rows: [{ 1: 1 }] });
    getDb.mockReturnValue({ execute });

    const res = await GET();

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toMatchObject({
      status: "ready",
      checks: { database: "ok" },
    });
    expect(execute).toHaveBeenCalledOnce();
  });

  it("returns 503 when the database probe fails", async () => {
    runtime.DATABASE_URL = "postgresql://example.test/news";
    getDb.mockReturnValue({ execute: vi.fn().mockRejectedValue(new Error("offline")) });

    const res = await GET();

    expect(res.status).toBe(503);
    await expect(res.json()).resolves.toMatchObject({
      status: "not_ready",
      checks: { database: "error" },
    });
  });
});
