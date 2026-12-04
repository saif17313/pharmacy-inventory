import { describe, expect, it } from "vitest";
import { businessDate, formatBDT, initials } from "@/lib/format";

describe("format", () => {
  it("formats BDT with South Asian grouping", () => {
    expect(formatBDT(123456.5)).toBe("৳1,23,456.50");
    expect(formatBDT("1000", { symbol: false })).toBe("1,000.00");
    expect(formatBDT(Number.NaN)).toBe("—");
  });

  it("computes the Asia/Dhaka business date", () => {
    expect(businessDate(new Date("2026-12-04T17:59:59Z"))).toBe("2026-12-04");
    expect(businessDate(new Date("2026-12-04T18:00:00Z"))).toBe("2026-12-05");
  });

  it("builds initials", () => {
    expect(initials("Saif Rahman")).toBe("SR");
    expect(initials("  ")).toBe("?");
  });
});
