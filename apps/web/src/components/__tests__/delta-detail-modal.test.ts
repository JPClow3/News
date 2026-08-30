import { describe, expect, it } from "vitest";
import { getSupportingArticles } from "../delta-detail-modal";

describe("delta evidence membership", () => {
  it("only returns articles explicitly named by sourceArticleIds", () => {
    const articles = [
      { id: "supported", topicSlug: "russia-ukraine-war" },
      { id: "unrelated", topicSlug: "russia-ukraine-war" },
    ] as never[];

    const result = getSupportingArticles(
      { id: "delta-1", direction: "up", statement: "Change", sourceArticleIds: ["supported"] } as never,
      articles,
    );

    expect(result.map((article) => article.id)).toEqual(["supported"]);
  });
});
