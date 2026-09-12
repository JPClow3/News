import { z } from "zod";

/* ── Source provenance ─────────────────────────────────────────── */

/**
 * Describes how an article entered the evidence stream. This is provenance,
 * not a truth or reliability score: a first-party announcement and an
 * independent publisher report can both be useful while serving different
 * evidentiary roles in a briefing.
 */
export const SOURCE_KIND_VALUES = [
  "publisher",
  "first_party",
  "research",
  "government",
  "wire",
  "aggregator",
  "social",
  "unknown",
] as const;

export const sourceKindSchema = z.enum(SOURCE_KIND_VALUES);
export type SourceKind = z.infer<typeof sourceKindSchema>;

/* ── Framing axis ─────────────────────────────────────────────── */

export const FRAMING_MIN = -100;
export const FRAMING_MAX = 100;
export const COVERAGE_BUCKET_BOUNDARY = 33;

export type CoverageBucket = "left" | "center" | "right";

export function coverageBucket(score: number): CoverageBucket {
  if (score < -COVERAGE_BUCKET_BOUNDARY) return "left";
  if (score > COVERAGE_BUCKET_BOUNDARY) return "right";
  return "center";
}

export const coverageSplitSchema = z.object({
  left: z.number().min(0).max(100),
  center: z.number().min(0).max(100),
  right: z.number().min(0).max(100),
});
export type CoverageSplit = z.infer<typeof coverageSplitSchema>;

/**
 * Calculates integer percentages summing to exactly 100 using the
 * Hare-Niemeyer (Largest Remainder) method. Avoids 99% or 101% artifacts
 * from independent rounding.
 */
export function calculateExactPercentages(
  counts: Record<string, number>,
): Record<string, number> {
  const keys = Object.keys(counts);
  const total = Object.values(counts).reduce((acc, c) => acc + c, 0);
  if (total === 0) {
    return Object.fromEntries(keys.map((k) => [k, 0]));
  }

  const raw = keys.map((key) => {
    const val = (counts[key] / total) * 100;
    const floor = Math.floor(val);
    return { key, floor, remainder: val - floor };
  });

  const allocated = raw.reduce((sum, item) => sum + item.floor, 0);
  let remainderToDistribute = 100 - allocated;

  // Distribute remainders in descending order of fractional remainder
  const sorted = [...raw].sort((a, b) => b.remainder - a.remainder);

  const result: Record<string, number> = {};
  for (const item of sorted) {
    let add = 0;
    if (remainderToDistribute > 0) {
      add = 1;
      remainderToDistribute -= 1;
    }
    result[item.key] = item.floor + add;
  }
  return result;
}

/**
 * Blends an article framing score with an outlet baseline prior into an
 * effective lean score in [-100, 100]. Article evidence outweighs the
 * publication prior. When framing confidence is provided, it scales the
 * weight given to the article evidence.
 */
export function effectiveLean(
  articleScore?: number | null,
  baselineScore?: number | null,
  confidence?: number | null,
): number | null {
  const hasArticle = articleScore != null && Number.isFinite(articleScore);
  const hasBaseline = baselineScore != null && Number.isFinite(baselineScore);

  if (!hasArticle && !hasBaseline) return null;
  if (hasArticle && !hasBaseline) return clampFramingScore(articleScore);
  if (!hasArticle && hasBaseline) return clampFramingScore(baselineScore);

  // Both are present: blend with confidence weighting.
  // When confidence is high (e.g. 80-100%), article weight is up to 2.0.
  // Minimum article weight is 0.5 so article evidence always factors in.
  const articleWeight =
    confidence != null && Number.isFinite(confidence)
      ? Math.max(0.5, (confidence / 100) * 2)
      : 2;
  const baselineWeight = 1;

  const blended =
    (articleScore! * articleWeight + baselineScore! * baselineWeight) /
    (articleWeight + baselineWeight);
  return clampFramingScore(Math.round(blended * 10) / 10);
}

export type CoverageSplitMember = {
  articleScore?: number | null;
  baseline?: number | null;
  confidence?: number | null;
  framingConfidence?: number | null;
  dedupeOf?: string | null;
};

export type CoverageSplitOptions = {
  minArticles?: number;
  skipDedupe?: boolean;
};

/**
 * Blends article-level scores with outlet baselines, normalizes by weight,
 * and buckets the result into L/C/R percentages summing to exactly 100.
 */
export function computeCoverageSplit(
  members: CoverageSplitMember[],
  options?: CoverageSplitOptions,
): CoverageSplit {
  const counts: Record<CoverageBucket, number> = { left: 0, center: 0, right: 0 };
  let total = 0;
  const skipDedupe = options?.skipDedupe ?? true;

  for (const m of members) {
    if (skipDedupe && m.dedupeOf) continue;
    const score = effectiveLean(
      m.articleScore,
      m.baseline,
      m.confidence ?? m.framingConfidence,
    );
    if (score == null) continue;
    counts[coverageBucket(score)] += 1;
    total += 1;
  }

  if (total === 0 || (options?.minArticles != null && total < options.minArticles)) {
    return { left: 0, center: 0, right: 0 };
  }

  const exact = calculateExactPercentages(counts);
  return {
    left: exact.left ?? 0,
    center: exact.center ?? 0,
    right: exact.right ?? 0,
  };
}

export const MIN_ARTICLES_FOR_SPLIT = 5;

export function canShowCoverageSplit(memberCount: number): boolean {
  return memberCount >= MIN_ARTICLES_FOR_SPLIT;
}

/* ── Framing labels & difference statements ───────────────────── */

export function clampFramingScore(score: number): number {
  if (!Number.isFinite(score)) return 0;
  return Math.max(FRAMING_MIN, Math.min(FRAMING_MAX, score));
}

export const FRAMING_LABEL_BANDS = [
  { max: -60, label: "Far Left" },
  { max: -35, label: "Left" },
  { max: -12, label: "Lean Left" },
  { max: 12, label: "Center" },
  { max: 35, label: "Lean Right" },
  { max: 60, label: "Right" },
  { max: Infinity, label: "Far Right" },
] as const;

export function framingLabel(score: number): string {
  const clamped = clampFramingScore(score);
  for (const band of FRAMING_LABEL_BANDS) {
    if (clamped <= band.max) return band.label;
  }
  return "Center";
}

export const LOW_CONFIDENCE_THRESHOLD = 50;

/** Difference direction of an article score relative to its outlet baseline. */
export type DifferenceDirection = "more_neutral" | "same" | "more_pronounced";

export const NEUTRAL_DEADBAND = 8;

export function baselineDifference(
  articleScore: number,
  baselineScore: number,
): DifferenceDirection {
  const absArticle = Math.abs(articleScore);
  const absBaseline = Math.abs(baselineScore);

  // If both article and baseline are within the neutral deadband,
  // they are both centered and therefore consistent.
  if (absArticle <= NEUTRAL_DEADBAND && absBaseline <= NEUTRAL_DEADBAND) {
    return "same";
  }

  // Same side of the spectrum?
  const sameSide =
    (articleScore <= 0 && baselineScore <= 0) ||
    (articleScore >= 0 && baselineScore >= 0);

  if (!sameSide) {
    // Crossed the center: whichever has smaller magnitude is more neutral.
    return absArticle < absBaseline ? "more_neutral" : "more_pronounced";
  }

  if (Math.abs(absArticle - absBaseline) <= NEUTRAL_DEADBAND) return "same";
  return absArticle < absBaseline ? "more_neutral" : "more_pronounced";
}

export function differenceStatement(
  articleScore: number,
  baselineScore: number,
  outletName: string,
): string {
  const dir = baselineDifference(articleScore, baselineScore);
  switch (dir) {
    case "more_neutral":
      return `More neutral than ${outletName}'s typical political coverage`;
    case "more_pronounced":
      return `More pronounced than ${outletName}'s typical political coverage`;
    case "same":
      return `Consistent with ${outletName}'s typical political coverage`;
  }
}

/* ── Analysis panels (LLM output contract) ────────────────────── */

export const languageFindingsSchema = z.object({
  overallLabel: z.string(),
  emotionalLanguage: z.object({
    level: z.enum(["low", "moderate", "high"]),
    examples: z.array(z.string()).default([]),
  }),
  attributionStyle: z.string(),
  loadedTerminology: z
    .array(
      z.object({
        phrase: z.string(),
        reason: z.string(),
        neutralAlternative: z.string().optional(),
      }),
    )
    .default([]),
});
export type LanguageFindings = z.infer<typeof languageFindingsSchema>;

export type QualityCheckItem = {
  status: "pass" | "caution" | "fail";
  text: string;
};

export const qualityChecklistSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      status: z.enum(["pass", "caution", "fail"]),
      text: z.string(),
    }),
  ),
  grade: z.enum(["high", "medium", "low"]),
});
export type QualityChecklist = z.infer<typeof qualityChecklistSchema>;

/**
 * Deterministically computes the overall source quality grade ("high" | "medium" | "low")
 * from checklist outcomes, as specified in docs/bias-scoring.md.
 */
export function computeQualityGrade(
  items: Array<{ id?: string; status: "pass" | "caution" | "fail"; text?: string }>,
): "high" | "medium" | "low" {
  if (!items || items.length === 0) return "medium";

  let passes = 0;
  let cautions = 0;
  let fails = 0;
  let hasCriticalFail = false;

  for (const item of items) {
    if (item.status === "pass") {
      passes += 1;
    } else if (item.status === "caution") {
      cautions += 1;
    } else if (item.status === "fail") {
      fails += 1;
      const textLower = (item.text ?? "").toLowerCase();
      const idLower = (item.id ?? "").toLowerCase();
      if (
        idLower.includes("unverified") ||
        idLower.includes("fact") ||
        textLower.includes("unverified")
      ) {
        hasCriticalFail = true;
      }
    }
  }

  // Critical failure (unverified claims as fact) disqualifies from "high".
  // Multiple fails trigger "low".
  if (fails >= 2) {
    return "low";
  }
  if (hasCriticalFail) {
    return "medium";
  }

  // High quality: all passes or at most 1 caution, 0 fails, and majority pass.
  const total = items.length;
  if (fails === 0 && cautions <= 1 && passes >= 1 && passes / total >= 0.6) {
    return "high";
  }

  // Low quality: more fails/cautions than passes, or very few passes
  if (fails >= 2 || (fails + cautions > passes && passes <= 1)) {
    return "low";
  }

  return "medium";
}

export type ArticleReliabilityInput = {
  checklist: QualityChecklist;
  languageFindings?: LanguageFindings | null;
  sourceKind?: SourceKind | null;
};

/**
 * Computes an explainable 0..100 reliability score for an analyzed article,
 * grounded in checklist outcomes, language findings, and source provenance.
 */
export function computeArticleReliabilityScore(input: ArticleReliabilityInput): number {
  const { checklist, languageFindings, sourceKind } = input;
  const items = checklist.items;

  if (!items || items.length === 0) {
    switch (checklist.grade) {
      case "high": return 90;
      case "medium": return 75;
      case "low": return 50;
    }
  }

  let itemPoints = 0;
  let maxItemPoints = 0;

  for (const item of items) {
    const idLower = (item.id ?? "").toLowerCase();
    const textLower = (item.text ?? "").toLowerCase();
    const isCritical =
      idLower.includes("unverified") ||
      idLower.includes("fact") ||
      textLower.includes("unverified");

    const weight = isCritical ? 2 : 1;
    maxItemPoints += 100 * weight;

    if (item.status === "pass") {
      itemPoints += 100 * weight;
    } else if (item.status === "caution") {
      itemPoints += 55 * weight;
    } else {
      itemPoints += isCritical ? 0 : 20 * weight;
    }
  }

  const checklistScore = maxItemPoints > 0 ? (itemPoints / maxItemPoints) * 100 : 75;

  let baseScore = checklistScore;
  if (checklist.grade === "high") {
    baseScore = Math.max(80, Math.min(98, baseScore));
  } else if (checklist.grade === "low") {
    baseScore = Math.min(65, baseScore);
  } else {
    baseScore = Math.max(60, Math.min(85, baseScore));
  }

  let languagePenalty = 0;
  if (languageFindings) {
    if (languageFindings.emotionalLanguage.level === "high") {
      languagePenalty += 8;
    } else if (languageFindings.emotionalLanguage.level === "moderate") {
      languagePenalty += 3;
    }

    const loadedCount = languageFindings.loadedTerminology?.length ?? 0;
    languagePenalty += Math.min(10, loadedCount * 2.5);
  }

  let provenanceAdjustment = 0;
  if (sourceKind === "wire" || sourceKind === "research") {
    provenanceAdjustment += 4;
  } else if (sourceKind === "government" || sourceKind === "first_party") {
    provenanceAdjustment += 2;
  } else if (sourceKind === "social" || sourceKind === "unknown") {
    languagePenalty += 5;
  }

  const finalScore = Math.round(baseScore - languagePenalty + provenanceAdjustment);
  return Math.max(10, Math.min(99, finalScore));
}

/**
 * Computes an objectivity/neutrality tone score (0..100) from LanguageFindings.
 * 100 indicates completely measured, neutral language with rigorous attribution.
 */
export function computeLanguageToneScore(findings: LanguageFindings): number {
  let score = 100;

  if (findings.emotionalLanguage.level === "high") {
    score -= 35;
  } else if (findings.emotionalLanguage.level === "moderate") {
    score -= 15;
  }

  const loadedCount = findings.loadedTerminology?.length ?? 0;
  score -= Math.min(40, loadedCount * 8);

  const attr = findings.attributionStyle?.toLowerCase() ?? "";
  if (attr.includes("anonymous") || attr.includes("unnamed") || attr.includes("unclear")) {
    score -= 10;
  } else if (attr.includes("named") || attr.includes("official") || attr.includes("primary")) {
    score += 5;
  }

  return Math.max(0, Math.min(100, Math.round(score)));
}

/**
 * Derives an overall tone label from language sub-findings, fulfilling docs/bias-scoring.md.
 */
export function deriveLanguageOverallLabel(findings: {
  emotionalLevel: "low" | "moderate" | "high";
  loadedCount: number;
}): string {
  if (findings.emotionalLevel === "low" && findings.loadedCount === 0) {
    return "Mostly neutral";
  }
  if (findings.emotionalLevel === "high" || findings.loadedCount >= 3) {
    return "Emotionally charged & loaded";
  }
  if (findings.emotionalLevel === "moderate" || findings.loadedCount > 0) {
    return "Moderately loaded";
  }
  return "Mostly neutral";
}

export type OutletJournalisticRating = "high" | "medium" | "low";

/**
 * Maps an outlet's categorical rating ("high" | "medium" | "low") and
 * baseline confidence to a numerical reliability score (0..100).
 */
export function outletRatingToReliabilityScore(
  rating: OutletJournalisticRating,
  baselineConfidence?: number | null,
): number {
  const conf =
    baselineConfidence != null && Number.isFinite(baselineConfidence)
      ? Math.max(0, Math.min(100, baselineConfidence))
      : 80;

  switch (rating) {
    case "high":
      return Math.round(88 + (conf / 100) * 10);
    case "medium":
      return Math.round(70 + (conf / 100) * 15);
    case "low":
      return Math.round(35 + (conf / 100) * 30);
  }
}

/**
 * Maps a numerical reliability score to a categorical outlet rating.
 */
export function reliabilityScoreToOutletRating(score: number): OutletJournalisticRating {
  if (score >= 88) return "high";
  if (score >= 68) return "medium";
  return "low";
}

export const analysisSchema = z.object({
  articleId: z.string().uuid(),
  version: z.number().int().positive(),
  framingScore: z.number().min(FRAMING_MIN).max(FRAMING_MAX),
  framingConfidence: z.number().min(0).max(100),
  languageFindings: languageFindingsSchema,
  qualityChecklist: qualityChecklistSchema,
  framingProse: z.string().min(1),
  comparisonProse: z.string().nullable().default(null),
  modelId: z.string(),
  promptVersion: z.string(),
});
export type Analysis = z.infer<typeof analysisSchema>;

/* ── Deltas ───────────────────────────────────────────────────── */

export const deltaDirectionSchema = z.enum(["up", "down", "flat", "new"]);
export type DeltaDirection = z.infer<typeof deltaDirectionSchema>;

export const DELTA_DIRECTION_SYMBOLS: Record<DeltaDirection, string> = {
  up: "↑",
  down: "↓",
  flat: "→",
  new: "NEW",
};

export const deltaSchema = z.object({
  direction: deltaDirectionSchema,
  statement: z.string().min(1),
  sourceArticleIds: z.array(z.string().uuid()).default([]),
});
export type Delta = z.infer<typeof deltaSchema>;

/* ── Topic page view models ───────────────────────────────────── */

export const topicOverviewSchema = z.object({
  topic: z.object({
    slug: z.string(),
    displayName: z.string(),
    icon: z.string(),
  }),
  updatedAt: z.string(),
  situationMd: z.string(),
  deltas: z.array(deltaSchema),
  events: z.array(
    z.object({
      title: z.string(),
      sourceCount: z.number().int().nonnegative(),
      coverage: coverageSplitSchema.nullable(),
    }),
  ),
});
export type TopicOverview = z.infer<typeof topicOverviewSchema>;
