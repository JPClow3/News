import { describe, expect, it } from "vitest";
import { briefingKey, buildExtractiveDigest, createOpenAIBriefingProvider, validateBriefingDraft } from "./index";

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

  it("requires situation citations to come from supplied article URLs", () => {
    const articleId = "00000000-0000-4000-8000-000000000001";
    const citations = [{ id: articleId, url: "https://example.test/report" }];
    const draft = {
      ...base,
      situationMd: "The report describes a material change. [Read the report](https://example.test/report)",
      deltas: [],
    };

    expect(validateBriefingDraft(draft, [articleId], citations)).toEqual(draft);
    expect(() => validateBriefingDraft({ ...base, deltas: [] }, [articleId], citations)).toThrow("Every briefing situation paragraph");
    expect(() => validateBriefingDraft(
      { ...draft, situationMd: "The first paragraph is linked. [Read it](https://example.test/report)\n\nThe second paragraph is not." },
      [articleId],
      citations,
    )).toThrow("Every briefing situation paragraph");
    expect(() => validateBriefingDraft(
      { ...draft, situationMd: "The report describes a material change. [Read more](https://outside.test/report)" },
      [articleId],
      citations,
    )).toThrow("outside the supplied evidence set");
  });

  it("rejects briefing claims supported only by known syndications", () => {
    const original = "00000000-0000-4000-8000-000000000001";
    const syndicated = "00000000-0000-4000-8000-000000000002";
    const citations = [
      { id: original, url: "https://original.test/report" },
      { id: syndicated, url: "https://syndicated.test/report" },
    ];
    const situation = "The event is developing. [Original report](https://original.test/report)";

    expect(() => validateBriefingDraft(
      {
        ...base,
        situationMd: "The event is developing. [Syndicated report](https://syndicated.test/report)",
        deltas: [],
      },
      [original, syndicated],
      citations,
      [original],
    )).toThrow("independent article");
    expect(() => validateBriefingDraft(
      {
        ...base,
        situationMd: situation,
        deltas: [{ rank: 1, direction: "new", statement: "The event changed.", sourceArticleIds: [syndicated] }],
      },
      [original, syndicated],
      citations,
      [original],
    )).toThrow("independent supporting article");
  });

  it("does not allow independent validation without citation metadata", () => {
    expect(() => validateBriefingDraft(
      { ...base, deltas: [] },
      ["00000000-0000-4000-8000-000000000001"],
      [],
      ["00000000-0000-4000-8000-000000000001"],
    )).toThrow("supplied article citations");
  });
});

describe("extractive digest fallback", () => {
  it("prefers source diversity and keeps every displayed claim linked", () => {
    const digest = buildExtractiveDigest(
      "Energy Transition",
      [
        { id: "a", title: "Grid reform advances", outletName: "Outlet A", excerpt: "A short report.", publishedAt: "2026-08-30T11:00:00.000Z", url: "https://a.test/grid" },
        { id: "b", title: "Solar capacity rises", outletName: "Outlet A", excerpt: "Another report.", publishedAt: "2026-08-30T10:00:00.000Z", url: "https://a.test/solar" },
        { id: "c", title: "Policy update", outletName: "Outlet B", excerpt: "A second source.", publishedAt: "2026-08-30T09:00:00.000Z", url: "https://b.test/policy" },
      ],
      { now: new Date("2026-08-30T12:00:00.000Z"), maxArticles: 2 },
    );

    expect(digest.supportingArticleIds).toEqual(["a", "c"]);
    expect(digest.outletCount).toBe(2);
    expect(digest.situationMd).toContain("[Grid reform advances](https://a.test/grid)");
    expect(digest.situationMd).toContain("[Policy update](https://b.test/policy)");
    expect(digest.situationMd).toContain("2 reports from 2 outlets");
    expect(digest.situationMd).toContain("without inferring new claims");
  });

  it("labels non-publisher provenance in the extractive digest", () => {
    const digest = buildExtractiveDigest(
      "AI Safety",
      [{
        id: "first-party",
        title: "Research release",
        outletName: "OpenAI",
        sourceKind: "first_party",
        excerpt: "A product announcement.",
        publishedAt: "2026-08-30T11:00:00.000Z",
        url: "https://openai.com/news/research-release",
      }],
      { now: new Date("2026-08-30T12:00:00.000Z") },
    );

    expect(digest.situationMd).toContain("**OpenAI** *(first-party)* — [Research release](https://openai.com/news/research-release)");
  });

  it("falls back to the latest available window when the feed is quiet", () => {
    const digest = buildExtractiveDigest(
      "Research",
      [{ id: "old", title: "Older report", outletName: "Outlet", excerpt: null, publishedAt: "2026-08-28T12:00:00.000Z", url: "https://example.test/old" }],
      { now: new Date("2026-08-30T12:00:00.000Z") },
    );

    expect(digest.usedFallbackWindow).toBe(true);
    expect(digest.situationMd).toContain("latest available reports");
  });

  it("prefers distinct clustered developments before syndicated copies", () => {
    const digest = buildExtractiveDigest(
      "Research",
      [
        { id: "event-one-a", title: "Event one primary report", outletName: "Outlet A", eventId: "event-one", excerpt: "Primary", publishedAt: "2026-08-30T11:00:00.000Z", url: "https://a.test/one" },
        { id: "event-one-b", title: "Event one second report", outletName: "Outlet B", eventId: "event-one", excerpt: "Syndication", publishedAt: "2026-08-30T10:00:00.000Z", url: "https://b.test/one" },
        { id: "event-two", title: "Event two report", outletName: "Outlet C", eventId: "event-two", excerpt: "Another development", publishedAt: "2026-08-30T09:00:00.000Z", url: "https://c.test/two" },
        { id: "event-three", title: "Event three report", outletName: "Outlet D", eventId: "event-three", excerpt: "A third development", publishedAt: "2026-08-30T08:00:00.000Z", url: "https://d.test/three" },
      ],
      { now: new Date("2026-08-30T12:00:00.000Z"), maxArticles: 3 },
    );

    expect(digest.supportingArticleIds).toEqual(["event-one-a", "event-two", "event-three"]);
    expect(digest.outletCount).toBe(3);
  });

  it("prefers a known original over a newer syndicated copy", () => {
    const digest = buildExtractiveDigest(
      "Research",
      [
        { id: "syndicated", title: "Shared report", outletName: "Outlet B", dedupeOf: "original", excerpt: "Copied report", publishedAt: "2026-08-30T11:00:00.000Z", url: "https://b.test/shared" },
        { id: "original", title: "Shared report", outletName: "Outlet A", excerpt: "Original report", publishedAt: "2026-08-30T10:00:00.000Z", url: "https://a.test/shared" },
        { id: "other", title: "Separate development", outletName: "Outlet C", excerpt: "Independent report", publishedAt: "2026-08-30T09:00:00.000Z", url: "https://c.test/other" },
      ],
      { now: new Date("2026-08-30T12:00:00.000Z"), maxArticles: 2 },
    );

    expect(digest.supportingArticleIds).toEqual(["original", "other"]);
    expect(digest.situationMd).not.toContain("https://b.test/shared");
  });

  it("labels a syndicated row when no original report is available", () => {
    const digest = buildExtractiveDigest(
      "Ukraine",
      [{
        id: "syndicated",
        title: "Shared report",
        outletName: "Outlet B",
        dedupeOf: "missing-original",
        excerpt: "Copied report",
        publishedAt: "2026-08-30T11:00:00.000Z",
        url: "https://b.test/shared",
      }],
      { now: new Date("2026-08-30T12:00:00.000Z") },
    );

    expect(digest.situationMd).toContain("known syndication");
    expect(digest.situationMd).toContain("not independent corroboration");
    expect(digest.situationMd).toContain("[Shared report](https://b.test/shared)");
  });

  it("requests structured JSON from the briefing provider", async () => {
    let requestBody: { response_format?: unknown; messages?: Array<{ content?: string }> } | undefined;
    const provider = createOpenAIBriefingProvider({
      apiKey: "sk-test",
      fetchImpl: async (_input, init) => {
        requestBody = JSON.parse(String(init?.body)) as typeof requestBody;
        return new Response(JSON.stringify({
          choices: [{ message: { content: JSON.stringify({ situationMd: "The evidence is mixed.", deltas: [] }) } }],
        }), { status: 200 });
      },
    });

    await expect(provider({
      topicName: "Research",
      briefingDate: "2026-08-30",
      evidence: [{
        id: "00000000-0000-4000-8000-000000000001",
        title: "A report",
        outletName: "Outlet",
        sourceKind: "research",
        dedupeOf: "00000000-0000-4000-8000-000000000099",
        excerpt: "Evidence excerpt",
        publishedAt: "2026-08-30T11:00:00.000Z",
        url: "https://example.test/report",
        articleText: "Full article evidence with details that are not present in the feed excerpt.",
        articleTextSource: "snapshot",
        analysis: {
          framingScore: 12,
          framingConfidence: 78,
          framingProse: "The headline uses cautious language.",
          comparisonProse: "This report foregrounds the policy response more than the peer reports.",
          quality: { grade: "medium", cautions: ["Relies on one unnamed source."] },
          language: { overallLabel: "Mostly neutral", emotionalLevel: "low" },
        },
      }],
      previousBriefing: "Previous briefing text.\n\nPrevious deltas (comparison baseline only):\n- UP: Prior change (evidence: prior-article)",
    })).resolves.toEqual({ situationMd: "The evidence is mixed.", deltas: [] });
    expect(requestBody?.response_format).toEqual({ type: "json_object" });
    expect(requestBody?.messages?.[1]?.content).toContain("Evidence excerpt");
    expect(requestBody?.messages?.[1]?.content).toContain("source type: research");
    expect(requestBody?.messages?.[1]?.content).toContain("Known syndication of article 00000000-0000-4000-8000-000000000099");
    expect(requestBody?.messages?.[1]?.content).toContain("The headline uses cautious language.");
    expect(requestBody?.messages?.[1]?.content).toContain("Relies on one unnamed source.");
    expect(requestBody?.messages?.[1]?.content).toContain("policy response more than the peer reports");
    expect(requestBody?.messages?.[1]?.content).toContain("Full article evidence");
    expect(requestBody?.messages?.[1]?.content).toContain("UP: Prior change (evidence: prior-article)");
    expect(requestBody?.messages?.[0]?.content).toContain("exact supplied article URL");
    expect(requestBody?.messages?.[0]?.content).toContain("non-syndicated supplied article");
    expect(requestBody?.messages?.[0]?.content).toContain("Separate directly reported facts from attributed claims");
    expect(requestBody?.messages?.[0]?.content).toContain("Do not infer motives, causality, intent, or outcomes");
    expect(requestBody?.messages?.[0]?.content).toContain("Publisher feed excerpts may be incomplete");
    expect(requestBody?.messages?.[0]?.content).toContain("re-justify every current delta from current article evidence");
  });

  it("uses the three-attempt default for transient provider failures", async () => {
    const attempts: Array<{ status: string; attempt: number; backoffMs: number }> = [];
    let calls = 0;
    const provider = createOpenAIBriefingProvider({
      apiKey: "sk-test",
      onAttempt: (event) => { attempts.push(event); },
      fetchImpl: async () => {
        calls += 1;
        if (calls < 3) return new Response("busy", { status: 503, headers: { "retry-after": "0" } });
        return new Response(JSON.stringify({
          choices: [{ message: { content: JSON.stringify({ situationMd: "Recovered.", deltas: [] }) } }],
        }), { status: 200 });
      },
    });

    await expect(provider({
      topicName: "Research",
      briefingDate: "2026-08-30",
      evidence: [],
    })).resolves.toEqual({ situationMd: "Recovered.", deltas: [] });
    expect(attempts).toEqual([
      { status: "retrying", attempt: 1, backoffMs: 0, httpStatus: 503, errorMessage: "OpenAI briefing 503: busy", durationMs: expect.any(Number) },
      { status: "retrying", attempt: 2, backoffMs: 0, httpStatus: 503, errorMessage: "OpenAI briefing 503: busy", durationMs: expect.any(Number) },
      { status: "succeeded", attempt: 3, backoffMs: 0, httpStatus: 200, durationMs: expect.any(Number) },
    ]);
  });

  it("retries when a successful provider response body cannot be read", async () => {
    let calls = 0;
    const provider = createOpenAIBriefingProvider({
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
        return new Response(JSON.stringify({
          choices: [{ message: { content: JSON.stringify({ situationMd: "Recovered.", deltas: [] }) } }],
        }), { status: 200 });
      },
    });

    await expect(provider({
      topicName: "Research",
      briefingDate: "2026-08-30",
      evidence: [],
    })).resolves.toEqual({ situationMd: "Recovered.", deltas: [] });
    expect(calls).toBe(2);
  });
});
