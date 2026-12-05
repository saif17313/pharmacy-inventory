import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { checkUnits, parseTaka, toAttributeValues, unitCode } from "@/features/catalog/schema";
import { HIDEABLE_PAGES } from "@/features/settings/pages";

describe("unitCode", () => {
  it("makes stable codes from labels", () => {
    expect(unitCode("Strip (10)")).toBe("strip_10");
    expect(unitCode("Tablet")).toBe("tablet");
    expect(unitCode("10 ml bottle")).toBe("u10_ml_bottle");
    expect(unitCode("ট্যাবলেট")).toBe("unit");
  });
});

describe("checkUnits", () => {
  const u = (code: string, multiplier: number) => ({ code, label: code, multiplier, sellable: true, sealed_required: false });
  it("needs exactly one base unit", () => {
    expect(checkUnits([])).toMatch(/base unit/);
    expect(checkUnits([u("strip", 10)])).toMatch(/quantity of 1/);
    expect(checkUnits([u("a", 1), u("b", 1)])).toMatch(/quantity of 1/);
    expect(checkUnits([u("tablet", 1), u("strip", 10), u("box", 100)])).toBeNull();
  });
  it("rejects repeated unit names", () => {
    expect(checkUnits([u("tablet", 1), u("strip", 10), u("strip", 12)])).toMatch(/same name/);
  });
});

describe("parseTaka", () => {
  it("accepts plain and formatted amounts", () => {
    expect(parseTaka("12")).toBe(12);
    expect(parseTaka("৳1,200.50")).toBe(1200.5);
  });
  it("rejects more than 2 decimals or junk", () => {
    expect(parseTaka("1.234")).toBeNull();
    expect(parseTaka("-5")).toBeNull();
    expect(parseTaka("abc")).toBeNull();
  });
});

describe("toAttributeValues", () => {
  const fields = [
    { key: "pack_count", label: "Pack count", data_type: "number" as const, options: [] },
    { key: "cold_chain", label: "Cold chain", data_type: "boolean" as const, options: [] },
    { key: "storage", label: "Storage", data_type: "select" as const, options: ["Fridge"] },
  ];
  it("types values and treats empty as not set", () => {
    expect(toAttributeValues(fields, { pack_count: "12", cold_chain: "true", storage: "" }).values).toEqual({
      pack_count: 12,
      cold_chain: true,
      storage: null,
    });
  });
  it("rejects a non-number", () => {
    expect(toAttributeValues(fields, { pack_count: "ten" }).error).toMatch(/Pack count/);
  });
});

describe("hideable pages", () => {
  it("match the SQL setting options", () => {
    const sql = readFileSync("supabase/migrations/20261205100200_settings.sql", "utf8");
    const options = sql.match(/'pages\.hidden'[\s\S]*?'string_list', '\[\]', null, null, '(\[[^']*\])'/)?.[1];
    expect(JSON.parse(options ?? "[]")).toEqual([...HIDEABLE_PAGES]);
  });
});
