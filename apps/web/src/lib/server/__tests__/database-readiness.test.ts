import { describe, expect, it, vi } from "vitest";
import { hasRequiredSchema, probeDatabaseReadiness, REQUIRED_TABLES } from "../database-readiness";

describe("database readiness probe", () => {
  it("requires every durable collection table", () => {
    expect(hasRequiredSchema({ rows: REQUIRED_TABLES.map((table_name) => ({ table_name })) })).toBe(true);
    expect(hasRequiredSchema(REQUIRED_TABLES.map((table_name) => ({ table_name })))).toBe(true);
    expect(hasRequiredSchema({ rows: [{ table_name: "topics" }] })).toBe(false);
    expect(hasRequiredSchema([{ table_name: "topics" }])).toBe(false);
  });

  it("distinguishes a reachable database from missing migrations", async () => {
    const execute = vi.fn()
      .mockResolvedValueOnce({ rows: [{ "?column?": 1 }] })
      .mockResolvedValueOnce({ rows: [{ table_name: "topics" }] });

    await expect(probeDatabaseReadiness({ execute })).resolves.toEqual({
      database: "ok",
      schema: "unavailable",
    });
    expect(execute).toHaveBeenCalledTimes(2);
  });

  it("reports database transport errors without probing schema", async () => {
    const execute = vi.fn().mockRejectedValue(new Error("offline"));

    await expect(probeDatabaseReadiness({ execute })).resolves.toEqual({
      database: "error",
      schema: "unknown",
    });
    expect(execute).toHaveBeenCalledTimes(1);
  });
});
