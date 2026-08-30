import { describe, expect, it } from "vitest";
import { briefingKey, validateBriefingDraft } from "./index";

const base = {
  topicId: "topic-1",
  briefingDate: "2026-08-29",
  situationMd: "The situation is developing.",
  modelId: "model-v1",
  promptVersion: "prompt-v1",
};

describe("briefing evidence contract", () => {
  it("rejects deltas without evidence or with foreign article IDs", () => {
    const articleOne = "00000000-0000-4000-8000-000000000001";
    const articleTwo = "00000000-0000-4000-8000-000000000002";
    expect(() => validateBriefingDraft({ ...base, deltas: [{ rank: 1, direction: "new", statement: "No evidence", sourceArticleIds: [] }] }, [articleOne])).toThrow("at least one");
    expect(() => validateBriefingDraft({ ...base, deltas: [{ rank: 1, direction: "new", statement: "Foreign evidence", sourceArticleIds: [articleTwo] }] }, [articleOne])).toThrow("outside the topic evidence set");
  });

  it("sorts the persisted display order and provides an idempotency key", () => {
    const result = validateBriefingDraft({ ...base, deltas: [
      { rank: 2, direction: "flat", statement: "Second", sourceArticleIds: ["00000000-0000-4000-8000-000000000001"] },
      { rank: 1, direction: "up", statement: "First", sourceArticleIds: ["00000000-0000-4000-8000-000000000001"] },
    ] }, ["00000000-0000-4000-8000-000000000001"]);
    expect(result.deltas.map((delta) => delta.statement)).toEqual(["First", "Second"]);
    expect(briefingKey("topic-1", "2026-08-29")).toBe("topic-1:2026-08-29");
  });
});
