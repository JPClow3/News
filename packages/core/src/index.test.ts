import { describe, expect, it } from "vitest";
import {
  baselineDifference,
  calculateExactPercentages,
  canShowCoverageSplit,
  clampFramingScore,
  computeArticleReliabilityScore,
  computeCoverageSplit,
  computeLanguageToneScore,
  computeQualityGrade,
  coverageBucket,
  deriveLanguageOverallLabel,
  differenceStatement,
  effectiveLean,
  framingLabel,
  outletRatingToReliabilityScore,
  reliabilityScoreToOutletRating,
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

describe("calculateExactPercentages (Hare-Niemeyer)", () => {
  it("sums to 100 across 3-way tied splits", () => {
    const res = calculateExactPercentages({ left: 1, center: 1, right: 1 });
    expect(res.left + res.center + res.right).toBe(100);
    // 33.333% each -> one gets 34, others 33
    expect([res.left, res.center, res.right].sort()).toEqual([33, 33, 34]);
  });

  it("handles 0 counts gracefully", () => {
    expect(calculateExactPercentages({ left: 0, center: 0, right: 0 })).toEqual({
      left: 0,
      center: 0,
      right: 0,
    });
  });

  it("distributes largest remainder accurately", () => {
    // 2 of 3 = 66.666%, 1 of 3 = 33.333% -> 67% and 33%
    const res = calculateExactPercentages({ left: 2, center: 1, right: 0 });
    expect(res).toEqual({ left: 67, center: 33, right: 0 });
  });
});

describe("effectiveLean", () => {
  it("returns null when neither score is provided", () => {
    expect(effectiveLean(null, null)).toBeNull();
    expect(effectiveLean(undefined, undefined)).toBeNull();
  });

  it("uses article score when baseline is missing without doubling", () => {
    expect(effectiveLean(20, null)).toBe(20);
    expect(effectiveLean(-40, null)).toBe(-40);
  });

  it("uses baseline when article score is missing", () => {
    expect(effectiveLean(null, 15)).toBe(15);
    expect(effectiveLean(null, -25)).toBe(-25);
  });

  it("properly normalizes blended scores so two Center scores stay Center", () => {
    // Article 20, baseline 10 -> (20*2 + 10)/3 = 16.7 (Center)
    const lean = effectiveLean(20, 10);
    expect(lean).toBe(16.7);
    expect(coverageBucket(lean!)).toBe("center");
  });

  it("weights article score higher than baseline", () => {
    // Article 90, baseline -30 -> (90*2 - 30)/3 = 50 (Right)
    const lean = effectiveLean(90, -30);
    expect(lean).toBe(50);
    expect(coverageBucket(lean!)).toBe("right");
  });

  it("incorporates confidence weighting when supplied", () => {
    // High confidence (90%): article weight is 1.8 -> (80*1.8 + 0*1)/2.8 = 51.4
    const highConf = effectiveLean(80, 0, 90);
    expect(highConf).toBe(51.4);

    // Low confidence (20%): article weight is 0.5 -> (80*0.5 + 0*1)/1.5 = 26.7
    const lowConf = effectiveLean(80, 0, 20);
    expect(lowConf).toBe(26.7);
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

  it("matches the product-spec example distribution and sums to exactly 100", () => {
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

  it("guarantees exact 100% sum for odd numbers of articles", () => {
    const split = computeCoverageSplit([
      { articleScore: -80, baseline: -80 },
      { articleScore: -70, baseline: -70 },
      { articleScore: -75, baseline: -75 },
      { articleScore: 5, baseline: 5 },
      { articleScore: 10, baseline: 10 },
      { articleScore: 80, baseline: 80 },
      { articleScore: 90, baseline: 90 },
    ]);
    expect(split.left + split.center + split.right).toBe(100);
  });

  it("skips syndicated duplicates by default", () => {
    const split = computeCoverageSplit([
      { articleScore: -50, baseline: -50 },
      { articleScore: -50, baseline: -50, dedupeOf: "parent-article" },
      { articleScore: 50, baseline: 50 },
    ]);
    // The duplicate is skipped, leaving 1 left and 1 right (50% / 50%)
    expect(split).toEqual({ left: 50, center: 0, right: 50 });
  });

  it("respects minArticles threshold when supplied", () => {
    const members = [
      { articleScore: -50, baseline: -50 },
      { articleScore: 0, baseline: 0 },
    ];
    expect(computeCoverageSplit(members, { minArticles: 5 })).toEqual({
      left: 0,
      center: 0,
      right: 0,
    });
    expect(computeCoverageSplit(members, { minArticles: 2 })).toEqual({
      left: 50,
      center: 50,
      right: 0,
    });
  });
});

describe("canShowCoverageSplit", () => {
  it("requires the minimum threshold of 5", () => {
    expect(canShowCoverageSplit(4)).toBe(false);
    expect(canShowCoverageSplit(5)).toBe(true);
  });
});

describe("framingLabel & clampFramingScore", () => {
  it("maps scores to labels correctly", () => {
    expect(framingLabel(-80)).toBe("Far Left");
    expect(framingLabel(-45)).toBe("Left");
    expect(framingLabel(-25)).toBe("Lean Left");
    expect(framingLabel(0)).toBe("Center");
    expect(framingLabel(20)).toBe("Lean Right");
    expect(framingLabel(45)).toBe("Right");
    expect(framingLabel(64)).toBe("Far Right");
  });

  it("clamps extreme scores to boundaries", () => {
    expect(clampFramingScore(-150)).toBe(-100);
    expect(clampFramingScore(200)).toBe(100);
    expect(clampFramingScore(NaN)).toBe(0);
  });
});

describe("baselineDifference / differenceStatement", () => {
  it("detects more neutral than baseline", () => {
    expect(baselineDifference(-15, -35)).toBe("more_neutral");
    expect(differenceStatement(-15, -35, "NYT")).toContain("More neutral than NYT");
  });

  it("detects consistent with baseline inside deadband", () => {
    expect(baselineDifference(-38, -35)).toBe("same");
    expect(differenceStatement(-38, -35, "NYT")).toContain("Consistent with NYT");
  });

  it("detects same when both scores are within neutral deadband", () => {
    expect(baselineDifference(5, -5)).toBe("same");
    expect(baselineDifference(-4, 6)).toBe("same");
    expect(baselineDifference(0, 0)).toBe("same");
    expect(differenceStatement(5, -5, "Reuters")).toBe(
      "Consistent with Reuters's typical political coverage",
    );
  });

  it("detects more pronounced when crossing or exceeding baseline", () => {
    expect(baselineDifference(-60, -35)).toBe("more_pronounced");
    expect(baselineDifference(20, -35)).toBe("more_neutral");
  });
});

describe("computeQualityGrade", () => {
  it("computes high grade when all or nearly all items pass", () => {
    const items = [
      { id: "sources", status: "pass" as const, text: "Named sources" },
      { id: "documents", status: "pass" as const, text: "Primary documents linked" },
      { id: "multiple_sides", status: "pass" as const, text: "Multiple perspectives" },
      { id: "anonymous", status: "caution" as const, text: "Anonymous sourcing used with context" },
      { id: "unverified", status: "pass" as const, text: "No unverified claims presented as fact" },
    ];
    expect(computeQualityGrade(items)).toBe("high");
  });

  it("disqualifies high grade if unverified claims as fact fails", () => {
    const items = [
      { id: "sources", status: "pass" as const, text: "Named sources" },
      { id: "documents", status: "pass" as const, text: "Primary documents linked" },
      { id: "multiple_sides", status: "pass" as const, text: "Multiple perspectives" },
      { id: "unverified_claims", status: "fail" as const, text: "Unverified claims presented as fact" },
    ];
    expect(computeQualityGrade(items)).toBe("medium");
  });

  it("assigns low grade when multiple items fail", () => {
    const items = [
      { id: "sources", status: "fail" as const, text: "No named sources" },
      { id: "documents", status: "fail" as const, text: "No primary documents" },
      { id: "unverified_claims", status: "caution" as const, text: "Some unverified assertions" },
    ];
    expect(computeQualityGrade(items)).toBe("low");
  });
});

describe("computeArticleReliabilityScore", () => {
  it("computes high reliability for exemplary reporting", () => {
    const score = computeArticleReliabilityScore({
      checklist: {
        grade: "high",
        items: [
          { id: "named_sources", status: "pass", text: "Named sources" },
          { id: "documents", status: "pass", text: "Primary documents" },
          { id: "multiple_sides", status: "pass", text: "Multiple perspectives" },
          { id: "unverified", status: "pass", text: "No unverified claims" },
        ],
      },
      languageFindings: {
        overallLabel: "Mostly neutral",
        emotionalLanguage: { level: "low", examples: [] },
        attributionStyle: "Named officials on the record",
        loadedTerminology: [],
      },
      sourceKind: "wire",
    });
    expect(score).toBeGreaterThanOrEqual(92);
  });

  it("penalizes high emotional load, loaded terms, and unverified claims", () => {
    const score = computeArticleReliabilityScore({
      checklist: {
        grade: "low",
        items: [
          { id: "named_sources", status: "caution", text: "Mostly anonymous" },
          { id: "unverified_claims", status: "fail", text: "Unverified claims presented as fact" },
        ],
      },
      languageFindings: {
        overallLabel: "Sensationalist",
        emotionalLanguage: { level: "high", examples: ["catastrophic", "shocking"] },
        attributionStyle: "Vague assertions",
        loadedTerminology: [
          { phrase: "puppet regime", reason: "Derogatory framing" },
          { phrase: "cover-up", reason: "Presumes guilt" },
        ],
      },
      sourceKind: "unknown",
    });
    expect(score).toBeLessThanOrEqual(55);
  });
});

describe("computeLanguageToneScore & deriveLanguageOverallLabel", () => {
  it("scores high for clean neutral reporting", () => {
    const tone = computeLanguageToneScore({
      overallLabel: "Mostly neutral",
      emotionalLanguage: { level: "low", examples: [] },
      attributionStyle: "According to official named statements",
      loadedTerminology: [],
    });
    expect(tone).toBeGreaterThanOrEqual(95);
    expect(deriveLanguageOverallLabel({ emotionalLevel: "low", loadedCount: 0 })).toBe(
      "Mostly neutral",
    );
  });

  it("derives loaded label when multiple loaded terms exist", () => {
    expect(deriveLanguageOverallLabel({ emotionalLevel: "high", loadedCount: 3 })).toBe(
      "Emotionally charged & loaded",
    );
    expect(deriveLanguageOverallLabel({ emotionalLevel: "moderate", loadedCount: 1 })).toBe(
      "Moderately loaded",
    );
  });
});

describe("outletRatingToReliabilityScore & reliabilityScoreToOutletRating", () => {
  it("converts ratings and confidence into scores", () => {
    expect(outletRatingToReliabilityScore("high", 90)).toBe(97);
    expect(outletRatingToReliabilityScore("high", 80)).toBe(96);
    expect(outletRatingToReliabilityScore("medium", 80)).toBe(82);
    expect(outletRatingToReliabilityScore("low", 80)).toBe(59);
  });

  it("classifies scores into ratings", () => {
    expect(reliabilityScoreToOutletRating(95)).toBe("high");
    expect(reliabilityScoreToOutletRating(78)).toBe("medium");
    expect(reliabilityScoreToOutletRating(50)).toBe("low");
  });
});

