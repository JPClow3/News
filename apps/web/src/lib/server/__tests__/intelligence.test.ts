import { describe, expect, it } from "vitest";
import type { BriefingEvidence } from "@news/briefing";
import {
  coverageForClusterArticles,
  independentArticleIds,
  prioritizeBriefingRows,
  prioritizeBriefingSourceTextRows,
  shouldRefreshAnalysis,
  shouldRefreshBriefing,
  shouldRunCluster,
  shouldSkipBriefingPreflight,
} from "../intelligence";

describe("briefing evidence prioritization", () => {
  it("keeps known syndications out of independent freshness signals", () => {
    expect(independentArticleIds([
      { id: "copy", dedupeOf: "original" },
      { id: "original", dedupeOf: null },
      { id: "unlinked" },
    ])).toEqual(["original", "unlinked"]);
  });

  it("spends the full-text context budget across developments and outlets first", () => {
    const eventOne: NonNullable<BriefingEvidence["event"]> = {
      id: "event-1",
      title: "First development",
      sourceCount: 1,
      coverage: null,
    };
    const eventTwo: NonNullable<BriefingEvidence["event"]> = {
      id: "event-2",
      title: "Second development",
      sourceCount: 1,
      coverage: null,
    };
    const rows = [
      { id: "a", outletId: "outlet-a" },
      { id: "b", outletId: "outlet-a" },
      { id: "c", outletId: "outlet-b" },
      { id: "d", outletId: "outlet-c" },
    ];

    expect(prioritizeBriefingRows(rows, new Map([
      ["a", eventOne],
      ["b", eventOne],
      ["c", eventTwo],
    ]))).toEqual([rows[0], rows[2], rows[3], rows[1]]);
  });

  it("prioritizes original reports over known syndicated copies", () => {
    const event: NonNullable<BriefingEvidence["event"]> = {
      id: "event-1",
      title: "Shared development",
      sourceCount: 1,
      coverage: null,
    };
    const syndicated = { id: "copy", outletId: "outlet-copy", dedupeOf: "original" };
    const original = { id: "original", outletId: "outlet-original", dedupeOf: null };
    const independent = { id: "independent", outletId: "outlet-independent", dedupeOf: null };

    expect(prioritizeBriefingRows(
      [syndicated, original, independent],
      new Map([["copy", event], ["original", event]]),
    )).toEqual([original, independent, syndicated]);
  });

  it("spends the bounded snapshot budget on complete evidence first", () => {
    const rows = [
      { id: "feed-first", snapshotKey: null },
      { id: "snapshot-later", snapshotKey: "snapshot/later" },
      { id: "snapshot-last", snapshotKey: "snapshot/last" },
    ];

    expect(prioritizeBriefingSourceTextRows(rows, 2)).toEqual([rows[1], rows[2]]);
    expect(prioritizeBriefingSourceTextRows(rows, 4)).toEqual([rows[1], rows[2], rows[0]]);
  });
});

describe("analysis refresh policy", () => {
  it("revisits old prompt versions and analyses that gained peer context", () => {
    expect(shouldRefreshAnalysis(null, false)).toBe(true);
    expect(shouldRefreshAnalysis({ status: "failed", promptVersion: "analysis-v3-content-source-evidence" }, false)).toBe(true);
    expect(shouldRefreshAnalysis({ status: "ok", promptVersion: "analysis-v1-evidence-first", comparisonProse: null }, false)).toBe(true);
    expect(shouldRefreshAnalysis({ status: "ok", promptVersion: "analysis-v3-content-source-evidence", comparisonProse: null }, true)).toBe(true);
    expect(shouldRefreshAnalysis({ status: "ok", promptVersion: "analysis-v3-content-source-evidence", comparisonProse: "Compared." }, true)).toBe(false);
    expect(shouldRefreshAnalysis({ status: "ok", promptVersion: "analysis-v3-content-source-evidence", comparisonProse: null }, false)).toBe(false);
  });
});

describe("briefing refresh policy", () => {
  const updatedAt = new Date("2026-08-30T10:00:00Z");
  const current = { updatedAt, briefingDate: "2026-08-30", promptVersion: "briefing-v5-content-source-evidence" };

  it("refreshes after a prompt, article, or analysis update", () => {
    expect(shouldRefreshBriefing(null, null, null)).toBe(true);
    expect(shouldRefreshBriefing({ updatedAt, promptVersion: "briefing-v1-evidence-first" }, null, null)).toBe(true);
    expect(shouldRefreshBriefing(current, new Date("2026-08-30T10:01:00Z"), null)).toBe(true);
    expect(shouldRefreshBriefing(current, null, new Date("2026-08-30T10:01:00Z"))).toBe(true);
    expect(shouldRefreshBriefing(current, new Date("2026-08-30T10:00:00Z"), updatedAt)).toBe(false);
  });

  it("defers a lone same-outlet report but refreshes on independent coverage", () => {
    expect(shouldRefreshBriefing(
      current,
      new Date("2026-08-30T10:10:00Z"),
      null,
      { now: new Date("2026-08-30T10:10:00Z"), newArticleCount: 1, newOutletCount: 1 },
    )).toBe(false);
    expect(shouldRefreshBriefing(
      current,
      new Date("2026-08-30T10:10:00Z"),
      null,
      { now: new Date("2026-08-30T10:10:00Z"), newArticleCount: 1, newOutletCount: 2 },
    )).toBe(true);
    expect(shouldRefreshBriefing(
      current,
      new Date("2026-08-30T10:10:00Z"),
      null,
      { now: new Date("2026-08-30T10:10:00Z"), newArticleCount: 2, newOutletCount: 1 },
    )).toBe(true);
  });

  it("refreshes for a major event, a new day, or the staleness ceiling", () => {
    expect(shouldRefreshBriefing(
      current,
      new Date("2026-08-30T10:10:00Z"),
      null,
      { now: new Date("2026-08-30T10:10:00Z"), newArticleCount: 1, newOutletCount: 1, newMajorEventCount: 1 },
    )).toBe(true);
    expect(shouldRefreshBriefing(
      current,
      new Date("2026-08-31T00:01:00Z"),
      null,
      { now: new Date("2026-08-31T00:01:00Z"), currentBriefingDate: "2026-08-31", newArticleCount: 1, newOutletCount: 1 },
    )).toBe(true);
    expect(shouldRefreshBriefing(
      current,
      new Date("2026-08-30T10:10:00Z"),
      null,
      { now: new Date("2026-08-30T16:00:01Z"), newArticleCount: 1, newOutletCount: 1 },
    )).toBe(true);
  });
});

describe("cron preflight skips", () => {
  const previous = {
    updatedAt: new Date("2026-08-30T10:00:00.000Z"),
    promptVersion: "briefing-v5-content-source-evidence",
  };

  it("skips clustering when nothing was fetched after the last success", () => {
    const lastSuccess = new Date("2026-08-30T11:00:00.000Z");
    expect(shouldRunCluster(null, null)).toBe(false);
    expect(shouldRunCluster(new Date("2026-08-30T11:05:00.000Z"), null)).toBe(true);
    expect(shouldRunCluster(new Date("2026-08-30T10:30:00.000Z"), lastSuccess)).toBe(false);
    expect(shouldRunCluster(new Date("2026-08-30T11:05:00.000Z"), lastSuccess)).toBe(true);
  });

  it("skips the briefing read when the wider article set has nothing new", () => {
    expect(shouldSkipBriefingPreflight({
      independentArticleCount: 0,
      previous: null,
      latestAnalysisAt: null,
      latestIndependentFetchedAt: null,
    })).toBe(true);
    expect(shouldSkipBriefingPreflight({
      independentArticleCount: 2,
      previous,
      latestAnalysisAt: new Date("2026-08-30T09:00:00.000Z"),
      latestIndependentFetchedAt: new Date("2026-08-30T09:30:00.000Z"),
    })).toBe(true);
    expect(shouldSkipBriefingPreflight({
      independentArticleCount: 2,
      previous,
      latestAnalysisAt: new Date("2026-08-30T10:05:00.000Z"),
      latestIndependentFetchedAt: previous.updatedAt,
    })).toBe(false);
    expect(shouldSkipBriefingPreflight({
      independentArticleCount: 2,
      previous: null,
      latestAnalysisAt: null,
      latestIndependentFetchedAt: new Date("2026-08-30T10:05:00.000Z"),
    })).toBe(false);
  });
});

describe("cluster coverage calculation (coverageForClusterArticles)", () => {
  it("returns null when fewer than 5 independent articles have data", () => {
    const articles = [
      { baselineLean: -20, framingScore: -30 },
      { baselineLean: 0, framingScore: 5 },
      { baselineLean: 20, framingScore: 40 },
      { baselineLean: null, framingScore: null },
    ];
    // Only 3 have valid data (< 5) -> returns null
    expect(coverageForClusterArticles(articles)).toBeNull();
  });

  it("calculates exact 100% sum coverage split when at least 5 articles have data", () => {
    const articles = [
      { baselineLean: -45, framingScore: -50, framingConfidence: 80 },
      { baselineLean: -30, framingScore: -20, framingConfidence: 75 },
      { baselineLean: 0, framingScore: 0, framingConfidence: 85 },
      { baselineLean: 25, framingScore: 10, framingConfidence: 80 },
      { baselineLean: 45, framingScore: 50, framingConfidence: 80 },
    ];
    const split = coverageForClusterArticles(articles);
    expect(split).not.toBeNull();
    expect(split!.left + split!.center + split!.right).toBe(100);
  });

  it("excludes known syndications from coverage quorum and counts", () => {
    const articles = [
      { baselineLean: -45, framingScore: -50 },
      { baselineLean: -45, framingScore: -50, dedupeOf: "parent-id" }, // excluded
      { baselineLean: 0, framingScore: 0 },
      { baselineLean: 0, framingScore: 5 },
      { baselineLean: 45, framingScore: 40 },
    ];
    // 5 rows provided, but 1 is dedupeOf, leaving 4 independent -> below threshold (5) -> null
    expect(coverageForClusterArticles(articles)).toBeNull();
  });
});

