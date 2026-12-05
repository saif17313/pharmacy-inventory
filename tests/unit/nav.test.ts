import { describe, expect, it } from "vitest";
import { visibleNav } from "@/features/navigation/nav";

describe("navigation", () => {
  it("hides routes from later phases so there are no dead links", () => {
    const keys = visibleNav(["pos.sell", "studio.access"], 1).map((i) => i.key);
    expect(keys).toEqual(["home", "studio"]);
  });

  it("filters by permission", () => {
    expect(visibleNav([], 1).map((i) => i.key)).toEqual(["home"]);
    expect(visibleNav(["pos.sell"], 4).map((i) => i.key)).toContain("pos");
    expect(visibleNav(["alerts.view"], 4).map((i) => i.key)).not.toContain("alerts");
  });

  it("hides pages the owner chose, but never Home or Studio", () => {
    const keys = visibleNav(["catalog.view", "studio.access"], 2, ["catalog", "studio", "home"]).map((i) => i.key);
    expect(keys).toEqual(["home", "studio"]);
  });
});
