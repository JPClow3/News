import { describe, expect, it } from "vitest";
import { resolveSavedArticles } from "../user-store";

describe("saved article resolution", () => {
  it("resolves live article records cached by the topic page", () => {
    const live = { id: "live-1", title: "Live story" } as never;
    expect(resolveSavedArticles(["live-1"], { "live-1": live }, []).map((article) => article.id)).toEqual(["live-1"]);
  });

  it("keeps saved order and fixture compatibility", () => {
    const first = { id: "fixture-1" } as never;
    const second = { id: "fixture-2" } as never;
    expect(resolveSavedArticles(["fixture-2", "fixture-1"], {}, [first, second]).map((article) => article.id)).toEqual([
      "fixture-2",
      "fixture-1",
    ]);
  });
});
