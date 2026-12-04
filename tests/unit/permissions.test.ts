import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PERMISSIONS, can, canAny, isPermission } from "@/features/identity/permissions";

const migrationsDir = path.resolve(__dirname, "../../supabase/migrations");

function permissionKeysInSql(): string[] {
  const sql = readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .map((f) => readFileSync(path.join(migrationsDir, f), "utf8"))
    .join("\n");
  const block = sql.split("insert into public.permissions")[1]?.split("on conflict")[0] ?? "";
  return [...block.matchAll(/\(\s*'([a-z_.]+)'/g)].map((m) => m[1]);
}

describe("permission catalogue", () => {
  it("matches the SQL seed exactly", () => {
    expect([...permissionKeysInSql()].sort()).toEqual([...PERMISSIONS].sort());
  });

  it("has no duplicates", () => {
    expect(new Set(PERMISSIONS).size).toBe(PERMISSIONS.length);
  });

  it("checks permissions", () => {
    expect(can(["pos.sell"], "pos.sell")).toBe(true);
    expect(can(["pos.sell"], ["pos.sell", "pos.hold"])).toBe(false);
    expect(can(undefined, "pos.sell")).toBe(false);
    expect(canAny(["alerts.view"], ["pos.sell", "alerts.view"])).toBe(true);
    expect(isPermission("studio.access")).toBe(true);
    expect(isPermission("root.everything")).toBe(false);
  });
});
