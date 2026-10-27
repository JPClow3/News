import { describe, expect, it } from "vitest";
import { isHyperdriveConnectionString, postgresJsOptions } from "@news/db";

describe("postgres.js Hyperdrive options", () => {
  it("enables prepared statements only for Hyperdrive so queries are cacheable", () => {
    expect(isHyperdriveConnectionString("postgresql://user:pass@70ad4a7daf1f4ba6bf6c3aa0b79a20e0.hyperdrive.local:5432/news")).toBe(true);
    expect(postgresJsOptions("postgresql://user:pass@example.hyperdrive.local:5432/news")).toEqual({
      max: 5,
      prepare: true,
      fetch_types: false,
    });
  });

  it("keeps direct Postgres on the simple protocol", () => {
    const direct = "postgresql://news:news@localhost:5432/news";
    expect(isHyperdriveConnectionString(direct)).toBe(false);
    expect(postgresJsOptions(direct)).toEqual({ max: 5, prepare: false });
  });
});
