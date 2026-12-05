import { describe, expect, it } from "vitest";
import { checkUnits, parseTaka, unitCode } from "@/features/catalog/schema";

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
