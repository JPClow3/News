import { describe, expect, it } from "vitest";
import { resolveDatabaseUrl } from "../runtime-env";

describe("resolveDatabaseUrl", () => {
  it("prefers Hyperdrive connectionString over DATABASE_URL", () => {
    expect(
      resolveDatabaseUrl({
        hyperdrive: { connectionString: "postgresql://hyperdrive/news" },
        databaseUrl: "postgresql://secret/news",
      }),
    ).toBe("postgresql://hyperdrive/news");
  });

  it("falls back to DATABASE_URL when Hyperdrive is absent", () => {
    expect(
      resolveDatabaseUrl({
        hyperdrive: undefined,
        databaseUrl: "postgresql://secret/news",
      }),
    ).toBe("postgresql://secret/news");
  });

  it("returns undefined when neither source is set", () => {
    expect(resolveDatabaseUrl({})).toBeUndefined();
  });

  it("ignores blank Hyperdrive strings and falls back", () => {
    expect(
      resolveDatabaseUrl({
        hyperdrive: { connectionString: "  " },
        databaseUrl: "postgresql://secret/news",
      }),
    ).toBe("postgresql://secret/news");
  });
});
