import { describe, expect, it } from "vitest";
import {
  baselineDifference,
  canShowCoverageSplit,
  computeCoverageSplit,
  coverageBucket,
  differenceStatement,
  framingLabel,
} from "./index";

describe("coverageBucket", () => {
  it("buckets below -33 as left", () => {
    expect(coverageBucket(-34)).toBe("left");
    expect(coverageBucket(-100)).toBe("left");
  });

  it("buckets within ±33 as center", () => {
    expect(coverageBucket(-33)).toBe("center");
    expect(coverageBucket(0)).toBe("center");
    expect(coverageBucket(33)).toBe("center");
  });

  it("buckets above +33 as right", () => {
    expect(coverageBucket(34)).toBe("right");
    expect(coverageBucket(100)).toBe("right");
  });
});

describe("computeCoverageSplit", () => {
  it("returns zeros with no members", () => {
    expect(computeCoverageSplit([])).toEqual({ left: 0, center: 0, right: 0 });
  });

  it("skips members with no data", () => {
    const split = computeCoverageSplit([{ articleScore: null, baseline: null }]);
    expect(split).toEqual({ left: 0, center: 0, right: 0 });
  });

  it("weights article score double the outlet baseline", () => {
    // article +90, baseline -30 → weighted (180-30)/3 = 50 (right);
    // an unweighted average would be 30 (center), so this discriminates.
    const split = computeCoverageSplit([{ articleScore: 90, baseline: -30 }]);
    expect(split).toEqual({ left: 0, center: 0, right: 100 });
  });

  it("falls back to baseline when no article analysis exists", () => {
    const split = computeCoverageSplit([
      { articleScore: null, baseline: -50 },
      { articleScore: null, baseline: 50 },
    ]);
    expect(split).toEqual({ left: 50, center: 0, right: 50 });
  });

  it("matches the product-spec example distribution", () => {
    const members = [
      { articleScore: -40, baseline: -40 },
      { articleScore: 0, baseline: -10 },
      { articleScore: 10, baseline: -30 },
      { articleScore: 40, baseline: 40 },
      { articleScore: 45, baseline: 35 },
      { articleScore: 55, baseline: 60 },
    ];
    const split = computeCoverageSplit(members);
    expect(split.left + split.center + split.right).toBe(100);
    expect(split.left).toBe(17); // 1 of 6
    expect(split.center).toBe(33); // 2 of 6
    expect(split.right).toBe(50); // 3 of 6
  });

  it("rounds to percentages summing to ~100", () => {
    const split = computeCoverageSplit([
      { articleScore: -80, baseline: -80 },
      { articleScore: -70, baseline: -70 },
      { articleScore: -75, baseline: -75 },
      { articleScore: 5, baseline: 5 },
      { articleScore: 10, baseline: 10 },
      { articleScore: 80, baseline: 80 },
      { articleScore: 90, baseline: 90 },
    ]);
    expect(split.left + split.center + split.right).toBeGreaterThanOrEqual(99);
    expect(split.left + split.center + split.right).toBeLessThanOrEqual(101);
  });
});

describe("canShowCoverageSplit", () => {
  it("requires the minimum threshold", () => {
    expect(canShowCoverageSplit(4)).toBe(false);
    expect(canShowCoverageSplit(5)).toBe(true);
  });
});

describe("framingLabel", () => {
  it("maps scores to labels", () => {
    expect(framingLabel(-80)).toBe("Far Left");
    expect(framingLabel(-25)).toBe("Lean Left");
    expect(framingLabel(64)).toBe("Far Right");
    expect(framingLabel(0)).toBe("Center");
  });
});

describe("baselineDifference / differenceStatement", () => {
  it("detects more neutral than baseline", () => {
    // NYT baseline -35 (Left), article -15 → more neutral
    expect(baselineDifference(-15, -35)).toBe("more_neutral");
    expect(differenceStatement(-15, -35, "NYT")).toContain("More neutral than NYT");
  });

  it("detects consistent with baseline inside deadband", () => {
    expect(baselineDifference(-38, -35)).toBe("same");
    expect(differenceStatement(-38, -35, "NYT")).toContain("Consistent with NYT");
  });

  it("detects more pronounced when crossing or exceeding baseline", () => {
    expect(baselineDifference(-60, -35)).toBe("more_pronounced");
    expect(baselineDifference(20, -35)).toBe("more_neutral");
  });
});
