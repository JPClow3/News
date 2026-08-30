import { describe, expect, it } from "vitest";
import { analyzeArticle, validateAnalysis } from "./index";

const valid = {
  articleId: "00000000-0000-4000-8000-000000000001",
  version: 1,
  framingScore: 10,
  framingConfidence: 80,
  languageFindings: {
    overallLabel: "Mostly neutral",
    emotionalLanguage: { level: "low", examples: [] },
    attributionStyle: "Named sources",
    loadedTerminology: [],
  },
  qualityChecklist: { items: [{ id: "sources", status: "pass", text: "Named sources" }], grade: "high" },
  framingProse: "The article emphasizes the operational facts.",
  comparisonProse: null,
  modelId: "test-model",
  promptVersion: "test-v1",
};

describe("analysis contract", () => {
  it("rejects unvalidated output", () => {
    expect(() => validateAnalysis({ ...valid, framingScore: 1000 })).toThrow("Invalid article analysis payload");
  });

  it("pins version and provenance onto provider output", async () => {
    const result = await analyzeArticle(
      { articleId: valid.articleId, articleText: "text", version: 2, modelId: "model-v2", promptVersion: "prompt-v2" },
      async () => valid,
    );
    expect(result).toMatchObject({ version: 2, modelId: "model-v2", promptVersion: "prompt-v2" });
  });
});
