import { describe, expect, it } from "vitest";
import {
  InMemorySnapshotStore,
  snapshotKey,
} from "./snapshot";

describe("InMemorySnapshotStore", () => {
  it("stores and retrieves a value", async () => {
    const store = new InMemorySnapshotStore();
    const data = new TextEncoder().encode("<html>hi</html>");
    await store.put("topic/2026-08-26/a1.html.gz", data);
    const got = await store.get("topic/2026-08-26/a1.html.gz");
    expect(got).toEqual(data);
  });

  it("returns null for missing keys", async () => {
    const store = new InMemorySnapshotStore();
    expect(await store.get("missing")).toBeNull();
  });

  it("counts entries", async () => {
    const store = new InMemorySnapshotStore();
    await store.put("a", new Uint8Array([1, 2, 3]));
    await store.put("b", new Uint8Array([4]));
    expect(store.size()).toBe(2);
  });
});

describe("snapshotKey", () => {
  it("builds the canonical key shape from the doc", () => {
    const key = snapshotKey({
      topicId: "11111111-1111-1111-1111-111111111111",
      articleId: "22222222-2222-2222-2222-222222222222",
      publishedAt: new Date("2026-08-26T04:30:00Z"),
    });
    expect(key).toBe(
      "11111111-1111-1111-1111-111111111111/2026-08-26/22222222-2222-2222-2222-222222222222.html.gz",
    );
  });
});
