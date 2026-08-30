import { describe, expect, it, vi } from "vitest";

const { createDb } = vi.hoisted(() => ({ createDb: vi.fn() }));

vi.mock("@news/db", () => ({ createDb }));

import { runIntelligence } from "../intelligence";

describe("runIntelligence provider preflight", () => {
  it("records a missing provider as a durable per-topic stage failure", async () => {
    const topic = {
      id: "topic-1",
      slug: "ai-regulation",
      displayName: "AI Regulation",
      icon: "bot",
      query: {},
      status: "active" as const,
    };
    const insert = vi.fn(() => ({
      values: vi.fn(() => ({
        returning: vi.fn().mockResolvedValue([{ id: "run-1" }]),
      })),
    }));
    const update = vi.fn(() => ({
      set: vi.fn(() => ({
        where: vi.fn().mockResolvedValue([]),
      })),
    }));
    const select = vi.fn(() => ({
      from: vi.fn(() => ({
        where: vi.fn().mockResolvedValue([topic]),
      })),
    }));
    createDb.mockReturnValue({ select, insert, update });

    const [result] = await runIntelligence(
      { DATABASE_URL: "postgresql://example.test/news" },
      "analyze",
    );

    expect(result).toMatchObject({
      stage: "analyze",
      topicSlug: "ai-regulation",
      status: "failed",
      processed: 0,
      failed: 1,
      errors: ["analyze failed for ai-regulation: OPENAI_API_KEY is not configured"],
    });
    expect(insert).toHaveBeenCalledOnce();
    expect(update).toHaveBeenCalledOnce();
  });
});
