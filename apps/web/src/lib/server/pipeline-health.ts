import { desc, eq, inArray } from "drizzle-orm";
import { createDb } from "@news/db";
import * as schema from "@news/db/schema";

export type PipelineCheckStatus = "ok" | "partial" | "failed" | "running" | "interrupted" | "stale" | "missing";

type StoredRunStatus = "running" | "ok" | "partial" | "failed";

type PipelineRun = {
  startedAt: Date;
  finishedAt: Date | null;
  status: StoredRunStatus;
  metrics: Record<string, number>;
  errors: string[];
};

export type PipelineRunSummary = {
  status: PipelineCheckStatus;
  lastRunStatus: StoredRunStatus | null;
  startedAt: string | null;
  finishedAt: string | null;
  metrics: Record<string, number>;
  errorCount: number;
};

export type PipelineTopicHealth = {
  topicSlug: string;
  ingest: PipelineRunSummary;
  intelligence: {
    cluster: PipelineRunSummary;
    analyze: PipelineRunSummary;
    brief: PipelineRunSummary;
  };
};

export type PipelineHealth = {
  status: "ok" | "degraded" | "failed";
  generatedAt: string;
  topics: PipelineTopicHealth[];
};

export const INGEST_FRESHNESS_MS = 30 * 60 * 1_000;
export const INTELLIGENCE_FRESHNESS_MS = 3 * 60 * 60 * 1_000;

export function summarizePipelineRun(
  run: PipelineRun | null,
  now: Date,
  freshnessMs: number,
): PipelineRunSummary {
  if (!run) {
    return {
      status: "missing",
      lastRunStatus: null,
      startedAt: null,
      finishedAt: null,
      metrics: {},
      errorCount: 0,
    };
  }

  const anchor = run.finishedAt ?? run.startedAt;
  const ageMs = Math.max(0, now.getTime() - anchor.getTime());
  const status: PipelineCheckStatus = run.status === "running"
    ? ageMs > freshnessMs ? "interrupted" : "running"
    : ageMs > freshnessMs ? "stale" : run.status;

  return {
    status,
    lastRunStatus: run.status,
    startedAt: run.startedAt.toISOString(),
    finishedAt: run.finishedAt?.toISOString() ?? null,
    metrics: run.metrics,
    errorCount: run.errors.length,
  };
}

export function pipelineStatus(statuses: PipelineCheckStatus[]): PipelineHealth["status"] {
  if (statuses.some((status) => status === "failed" || status === "interrupted")) return "failed";
  return statuses.every((status) => status === "ok") ? "ok" : "degraded";
}

function latestRunsByKey<T extends { topicId: string }>(
  rows: T[],
  key: (row: T) => string,
): Map<string, T> {
  const latest = new Map<string, T>();
  for (const row of rows) {
    const rowKey = key(row);
    if (!latest.has(rowKey)) latest.set(rowKey, row);
  }
  return latest;
}

export async function readPipelineHealth(
  db: ReturnType<typeof createDb>,
  now = new Date(),
): Promise<PipelineHealth> {
  const topics = await db
    .select({ id: schema.topics.id, slug: schema.topics.slug })
    .from(schema.topics)
    .where(eq(schema.topics.status, "active"))
    .orderBy(schema.topics.slug);
  const topicIds = topics.map((topic) => topic.id);
  if (topicIds.length === 0) {
    return { status: "ok", generatedAt: now.toISOString(), topics: [] };
  }

  const ingestRows = await db
    .select({
      topicId: schema.ingestRuns.topicId,
      startedAt: schema.ingestRuns.startedAt,
      finishedAt: schema.ingestRuns.finishedAt,
      status: schema.ingestRuns.status,
      metrics: schema.ingestRuns.metrics,
      errors: schema.ingestRuns.errors,
    })
    .from(schema.ingestRuns)
    .where(inArray(schema.ingestRuns.topicId, topicIds))
    .orderBy(desc(schema.ingestRuns.startedAt))
    .limit(5_000);
  const intelligenceRows = await db
    .select({
      topicId: schema.intelligenceRuns.topicId,
      stage: schema.intelligenceRuns.stage,
      startedAt: schema.intelligenceRuns.startedAt,
      finishedAt: schema.intelligenceRuns.finishedAt,
      status: schema.intelligenceRuns.status,
      metrics: schema.intelligenceRuns.metrics,
      errors: schema.intelligenceRuns.errors,
    })
    .from(schema.intelligenceRuns)
    .where(inArray(schema.intelligenceRuns.topicId, topicIds))
    .orderBy(desc(schema.intelligenceRuns.startedAt))
    .limit(5_000);

  const latestIngest = latestRunsByKey(ingestRows, (row) => row.topicId);
  const latestIntelligence = latestRunsByKey(
    intelligenceRows,
    (row) => `${row.topicId}:${row.stage}`,
  );
  const topicHealth = topics.map((topic) => {
    const ingest = summarizePipelineRun(latestIngest.get(topic.id) ?? null, now, INGEST_FRESHNESS_MS);
    const cluster = summarizePipelineRun(latestIntelligence.get(`${topic.id}:cluster`) ?? null, now, INTELLIGENCE_FRESHNESS_MS);
    const analyze = summarizePipelineRun(latestIntelligence.get(`${topic.id}:analyze`) ?? null, now, INTELLIGENCE_FRESHNESS_MS);
    const brief = summarizePipelineRun(latestIntelligence.get(`${topic.id}:brief`) ?? null, now, INTELLIGENCE_FRESHNESS_MS);
    return {
      topicSlug: topic.slug,
      ingest,
      intelligence: { cluster, analyze, brief },
    };
  });
  const statuses = topicHealth.flatMap((topic) => [
    topic.ingest.status,
    topic.intelligence.cluster.status,
    topic.intelligence.analyze.status,
    topic.intelligence.brief.status,
  ]);
  return {
    status: pipelineStatus(statuses),
    generatedAt: now.toISOString(),
    topics: topicHealth,
  };
}
