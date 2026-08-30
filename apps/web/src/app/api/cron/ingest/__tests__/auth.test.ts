import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Hoist the mock function so the vi.mock factory can reference it without
// tripping the "Cannot access X before initialization" check.
const { runIngest } = vi.hoisted(() => ({
  runIngest: vi.fn<() => Promise<Array<{
    topicSlug: string;
    status: "ok" | "partial" | "failed";
    errors: string[];
    fetched: number;
    inserted: number;
    deduped: number;
    embedded: number;
    durationMs: number;
  }>>>(async () => [
    { topicSlug: "russia-ukraine-war", status: "ok", errors: [], fetched: 0, inserted: 0, deduped: 0, embedded: 0, durationMs: 0 },
  ]),
}));
const { cloudflareEnv } = vi.hoisted(() => ({
  cloudflareEnv: {} as Record<string, unknown>,
}));

vi.mock("server-only", () => ({}));
vi.mock("@opennextjs/cloudflare", () => ({
  getCloudflareContext: () => ({ env: cloudflareEnv }),
}));
vi.mock("@/lib/server/ingest", () => ({ runIngest }));

import { GET, POST } from "../route";

describe("/api/cron/ingest auth", () => {
  const original = process.env.CRON_SECRET;
  const originalNodeEnv = process.env.NODE_ENV;
  beforeEach(() => {
    delete process.env.CRON_SECRET;
    for (const key of Object.keys(cloudflareEnv)) delete cloudflareEnv[key];
    runIngest.mockClear();
  });
  afterEach(() => {
    if (original) process.env.CRON_SECRET = original;
    else delete process.env.CRON_SECRET;
    const env = process.env as Record<string, string | undefined>;
    if (originalNodeEnv) env.NODE_ENV = originalNodeEnv;
    else delete env.NODE_ENV;
  });

  it("rejects requests when CRON_SECRET is set and no auth is provided", async () => {
    process.env.CRON_SECRET = "shhh";
    const req = new Request("http://localhost/api/cron/ingest");
    const res = await GET(req);
    expect(res.status).toBe(401);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe("unauthorized");
    expect(runIngest).not.toHaveBeenCalled();
  });

  it("accepts requests with a matching Bearer token", async () => {
    process.env.CRON_SECRET = "shhh";
    const req = new Request("http://localhost/api/cron/ingest", {
      headers: { authorization: "Bearer shhh" },
    });
    const res = await GET(req);
    expect(res.status).toBe(200);
    expect(runIngest).toHaveBeenCalledOnce();
  });

  it("accepts requests with a matching X-Cron-Secret header", async () => {
    process.env.CRON_SECRET = "shhh";
    const req = new Request("http://localhost/api/cron/ingest", {
      headers: { "x-cron-secret": "shhh" },
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(runIngest).toHaveBeenCalledOnce();
  });

  it("allows unauthenticated requests without a secret outside production", async () => {
    const req = new Request("http://localhost/api/cron/ingest");
    const res = await GET(req);
    expect(res.status).toBe(200);
    expect(runIngest).toHaveBeenCalledOnce();
  });

  it("fails closed when production has no CRON_SECRET", async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    const res = await GET(new Request("http://localhost/api/cron/ingest"));
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ ok: false, code: "CRON_SECRET_MISSING" });
    expect(runIngest).not.toHaveBeenCalled();
  });

  it("passes an optional topic filter to the ingest runner", async () => {
    const req = new Request("http://localhost/api/cron/ingest?topic=ai-regulation");
    const res = await GET(req);

    expect(res.status).toBe(200);
    expect(runIngest).toHaveBeenCalledWith(expect.any(Object), "ai-regulation");
  });

  it("rejects requests with a wrong Bearer token", async () => {
    process.env.CRON_SECRET = "shhh";
    const req = new Request("http://localhost/api/cron/ingest", {
      headers: { authorization: "Bearer wrong" },
    });
    const res = await GET(req);
    expect(res.status).toBe(401);
    expect(runIngest).not.toHaveBeenCalled();
  });

  it("uses CRON_SECRET from Cloudflare Worker bindings", async () => {
    cloudflareEnv.CRON_SECRET = "worker-secret";
    const req = new Request("http://localhost/api/cron/ingest", {
      headers: { authorization: "Bearer worker-secret" },
    });

    const res = await GET(req);

    expect(res.status).toBe(200);
    expect(runIngest).toHaveBeenCalledOnce();
  });

  it("does not report partial topic failures as a successful run", async () => {
    runIngest.mockResolvedValueOnce([
      { topicSlug: "russia-ukraine-war", status: "partial", errors: ["feed failed"], fetched: 0, inserted: 0, deduped: 0, embedded: 0, durationMs: 0 },
    ]);
    const res = await GET(new Request("http://localhost/api/cron/ingest"));
    expect(res.status).toBe(207);
    expect(await res.json()).toMatchObject({ ok: false, status: "partial" });
  });

  it("does not run ingestion when the Worker binding token is wrong", async () => {
    cloudflareEnv.CRON_SECRET = "worker-secret";
    const req = new Request("http://localhost/api/cron/ingest", {
      headers: { authorization: "Bearer process-secret" },
    });

    const res = await GET(req);

    expect(res.status).toBe(401);
    expect(runIngest).not.toHaveBeenCalled();
  });
});
