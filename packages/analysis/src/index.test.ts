import { describe, expect, it } from "vitest";
import { analyzeArticle, createOpenAIAnalysisProvider, validateAnalysis } from "./index";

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

  it("reconciles qualityChecklist.grade deterministically from checklist items", () => {
    // Model claimed "high", but unverified claims failed
    const withFails = {
      ...valid,
      qualityChecklist: {
        grade: "high" as const,
        items: [
          { id: "sources", status: "pass" as const, text: "Named sources" },
          { id: "unverified_claims", status: "fail" as const, text: "Unverified claims presented as fact" },
        ],
      },
    };
    const validated = validateAnalysis(withFails);
    expect(validated.qualityChecklist.grade).toBe("medium");
  });

  it("pins version and provenance onto provider output", async () => {
    const result = await analyzeArticle(
      { articleId: valid.articleId, articleText: "text", version: 2, modelId: "model-v2", promptVersion: "prompt-v2" },
      async () => valid,
    );
    expect(result).toMatchObject({ version: 2, modelId: "model-v2", promptVersion: "prompt-v2" });
  });

  it("uses JSON mode and parses the provider response", async () => {
    let requestBody: { response_format?: unknown; messages?: Array<{ content?: string }> } | undefined;
    const provider = createOpenAIAnalysisProvider({
      apiKey: "sk-test",
      fetchImpl: async (_input, init) => {
        requestBody = JSON.parse(String(init?.body)) as typeof requestBody;
        return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(valid) } }] }), { status: 200 });
      },
    });

    await expect(provider({
      articleId: valid.articleId,
      articleText: "Publisher evidence",
      modelId: "test-model",
      promptVersion: "prompt-v1",
      sourceContext: "OpenAI (first_party)",
      comparisonContext: "[peer-id] Another outlet: A related report",
    })).resolves.toMatchObject({ framingScore: 10 });
    expect(requestBody?.response_format).toEqual({ type: "json_object" });
    expect(requestBody?.messages?.[1]?.content).toContain("Publisher evidence");
    expect(requestBody?.messages?.[1]?.content).toContain("SOURCE PROVENANCE (metadata, not proof): OpenAI (first_party)");
    expect(requestBody?.messages?.[1]?.content).toContain("Another outlet: A related report");
    expect(requestBody?.messages?.[0]?.content).toContain("Feed excerpts may be incomplete");
  });

  it("labels bounded article input so omitted context is not inferred", async () => {
    let requestBody: { messages?: Array<{ content?: string }> } | undefined;
    const provider = createOpenAIAnalysisProvider({
      apiKey: "sk-test",
      maxInputCharacters: 8,
      fetchImpl: async (_input, init) => {
        requestBody = JSON.parse(String(init?.body)) as typeof requestBody;
        return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(valid) } }] }), { status: 200 });
      },
    });

    await provider({
      articleId: valid.articleId,
      articleText: "A long article body with additional omitted context.",
      modelId: "test-model",
      promptVersion: "prompt-v1",
    });

    expect(requestBody?.messages?.[1]?.content).toContain("ARTICLE EVIDENCE (bounded excerpt; may omit context)");
    expect(requestBody?.messages?.[0]?.content).toContain("bounded or truncated");
  });

  it("uses the three-attempt default for transient provider failures", async () => {
    const attempts: Array<{ status: string; attempt: number; backoffMs: number; articleId?: string }> = [];
    let calls = 0;
    const provider = createOpenAIAnalysisProvider({
      apiKey: "sk-test",
      onAttempt: (event) => { attempts.push(event); },
      fetchImpl: async () => {
        calls += 1;
        if (calls < 3) return new Response("busy", { status: 429, headers: { "retry-after": "0" } });
        return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(valid) } }] }), { status: 200 });
      },
    });

    await expect(provider({
      articleId: valid.articleId,
      articleText: "Publisher evidence",
      modelId: "test-model",
      promptVersion: "prompt-v1",
    })).resolves.toMatchObject({ framingScore: 10 });
    expect(attempts).toEqual([
      { status: "retrying", attempt: 1, backoffMs: 0, articleId: valid.articleId, httpStatus: 429, errorMessage: "OpenAI analysis 429: busy", durationMs: expect.any(Number) },
      { status: "retrying", attempt: 2, backoffMs: 0, articleId: valid.articleId, httpStatus: 429, errorMessage: "OpenAI analysis 429: busy", durationMs: expect.any(Number) },
      { status: "succeeded", attempt: 3, backoffMs: 0, articleId: valid.articleId, httpStatus: 200, durationMs: expect.any(Number) },
    ]);
  });

  it("retries when a successful provider response body cannot be read", async () => {
    let calls = 0;
    const provider = createOpenAIAnalysisProvider({
      apiKey: "sk-test",
      maxAttempts: 2,
      fetchImpl: async () => {
        calls += 1;
        if (calls === 1) {
          const body = new ReadableStream<Uint8Array>({
            start(controller) {
              controller.error(new Error("body failed"));
            },
          });
          return new Response(body, { status: 200 });
        }
        return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(valid) } }] }), { status: 200 });
      },
    });

    await expect(provider({
      articleId: valid.articleId,
      articleText: "Publisher evidence",
      modelId: "test-model",
      promptVersion: "prompt-v1",
    })).resolves.toMatchObject({ framingScore: 10 });
    expect(calls).toBe(2);
  });
});
