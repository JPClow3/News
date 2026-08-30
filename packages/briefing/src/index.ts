import { deltaSchema, type Delta } from "@news/core";

export type BriefingDelta = Delta & { rank: number };

export type BriefingDraft = {
  topicId: string;
  briefingDate: string;
  situationMd: string;
  deltas: BriefingDelta[];
  modelId: string;
  promptVersion: string;
};

/** Validate a generated briefing and enforce evidence membership before persistence. */
export function validateBriefingDraft(
  draft: BriefingDraft,
  allowedArticleIds: Iterable<string>,
): BriefingDraft {
  if (!draft.situationMd.trim()) throw new Error("Briefing situation cannot be empty");
  const allowed = new Set(allowedArticleIds);
  for (const delta of draft.deltas) {
    const parsed = deltaSchema.safeParse(delta);
    if (!parsed.success) throw new Error(`Invalid briefing delta: ${parsed.error.message}`);
    if (parsed.data.sourceArticleIds.length === 0) {
      throw new Error(`Delta requires at least one supporting article: ${parsed.data.statement}`);
    }
    const unknown = parsed.data.sourceArticleIds.filter((id) => !allowed.has(id));
    if (unknown.length > 0) {
      throw new Error(`Delta cites articles outside the topic evidence set: ${unknown.join(", ")}`);
    }
  }
  return {
    ...draft,
    deltas: [...draft.deltas].sort((a, b) => a.rank - b.rank),
  };
}

export function briefingKey(topicId: string, briefingDate: string): string {
  return `${topicId}:${briefingDate}`;
}
