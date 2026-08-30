import { describe, expect, it } from "vitest";
import { pipelineStatus, summarizePipelineRun } from "../pipeline-health";

const now = new Date("2026-08-30T12:00:00.000Z");

describe("pipeline health summaries", () => {
  it("distinguishes fresh, stale, and interrupted runs", () => {
    expect(summarizePipelineRun({
      startedAt: new Date("2026-08-30T11:50:00.000Z"),
      finishedAt: new Date("2026-08-30T11:51:00.000Z"),
      status: "ok",
      metrics: { fetched: 4 },
      errors: [],
    }, now, 30 * 60 * 1_000)).toMatchObject({ status: "ok", metrics: { fetched: 4 } });
    expect(summarizePipelineRun({
      startedAt: new Date("2026-08-30T08:00:00.000Z"),
      finishedAt: new Date("2026-08-30T08:01:00.000Z"),
      status: "ok",
      metrics: {},
      errors: [],
    }, now, 30 * 60 * 1_000).status).toBe("stale");
    expect(summarizePipelineRun({
      startedAt: new Date("2026-08-30T08:00:00.000Z"),
      finishedAt: null,
      status: "running",
      metrics: {},
      errors: ["interrupted"],
    }, now, 30 * 60 * 1_000)).toMatchObject({ status: "interrupted", errorCount: 1 });
  });

  it("requires every stage to be fresh for an ok pipeline", () => {
    expect(pipelineStatus(["ok", "ok", "ok", "ok"])).toBe("ok");
    expect(pipelineStatus(["ok", "partial", "ok", "ok"])).toBe("degraded");
    expect(pipelineStatus(["ok", "interrupted", "ok", "ok"])).toBe("failed");
  });
});
