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
 * Blends article-level scores (weight 2) with outlet baselines (weight 1)
 * and buckets the result into L/C/R percentages summing to ~100.
 */
export function computeCoverageSplit(
  members: Array<{ articleScore?: number | null; baseline?: number | null }>,
): CoverageSplit {
  const counts: Record<CoverageBucket, number> = { left: 0, center: 0, right: 0 };
  let total = 0;

  for (const m of members) {
    // Article-level evidence outweighs the publication prior.
    const score =
      m.articleScore != null ? m.articleScore * 2 + (m.baseline ?? 0) * 1 : m.baseline;
    if (score == null) continue;
    counts[coverageBucket(score)] += 1;
    total += 1;
  }

  if (total === 0) return { left: 0, center: 0, right: 0 };

  const pct = (n: number) => Math.round((n / total) * 100);
  return {
    left: pct(counts.left),
    center: pct(counts.center),
    right: pct(counts.right),
  };
}

export const MIN_ARTICLES_FOR_SPLIT = 5;

export function canShowCoverageSplit(memberCount: number): boolean {
  return memberCount >= MIN_ARTICLES_FOR_SPLIT;
}

/* ── Framing labels & difference statements ───────────────────── */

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
  for (const band of FRAMING_LABEL_BANDS) {
    if (score <= band.max) return band.label;
  }
  return "Center";
}

export const LOW_CONFIDENCE_THRESHOLD = 50;

/** Difference direction of an article score relative to its outlet baseline. */
export type DifferenceDirection = "more_neutral" | "same" | "more_pronounced";

const NEUTRAL_DEADBAND = 8;

export function baselineDifference(
  articleScore: number,
  baselineScore: number,
): DifferenceDirection {
  const absArticle = Math.abs(articleScore);
  const absBaseline = Math.abs(baselineScore);

  // Same side of the spectrum?
  const sameSide =
    Math.sign(articleScore) === Math.sign(baselineScore) ||
    articleScore === 0 ||
    baselineScore === 0;
  if (!sameSide) {
    // Crossed the center — whichever has smaller magnitude is more neutral.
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
