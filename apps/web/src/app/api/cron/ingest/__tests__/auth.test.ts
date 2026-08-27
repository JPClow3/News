import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Hoist the mock function so the vi.mock factory can reference it without
// tripping the "Cannot access X before initialization" check.
const { runIngest } = vi.hoisted(() => ({
  runIngest: vi.fn(async () => [
    { topicSlug: "russia-ukraine-war", fetched: 0, inserted: 0, deduped: 0, embedded: 0, durationMs: 0 },
  ]),
}));

vi.mock("server-only", () => ({}));
vi.mock("@opennextjs/cloudflare", () => ({
  getCloudflareContext: () => {
    throw new Error("not in a Cloudflare request");
  },
}));
vi.mock("@/lib/server/ingest", () => ({ runIngest }));

import { GET, POST } from "../route";

describe("/api/cron/ingest auth", () => {
  const original = process.env.CRON_SECRET;
  beforeEach(() => {
    delete process.env.CRON_SECRET;
    runIngest.mockClear();
  });
  afterEach(() => {
    if (original) process.env.CRON_SECRET = original;
    else delete process.env.CRON_SECRET;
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

  it("allows unauthenticated requests when CRON_SECRET is not set", async () => {
    const req = new Request("http://localhost/api/cron/ingest");
    const res = await GET(req);
    expect(res.status).toBe(200);
    expect(runIngest).toHaveBeenCalledOnce();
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
});
