import { describe, expect, it } from "vitest";
import { MODULES, isModuleEnabled, validateToggle } from "@/features/settings/modules";

describe("module registry", () => {
  it("keeps SMS, barcode, thermal print and payment terminal OFF by default", () => {
    for (const key of ["sms_receipt", "barcode", "thermal_print", "payment_terminal", "customer_display", "ocr", "ai_assistant", "voice_search"] as const) {
      expect(isModuleEnabled(key), key).toBe(false);
    }
  });

  it("keeps mandatory safeguards on even if storage says off", () => {
    expect(isModuleEnabled("audit", { audit: false })).toBe(true);
    expect(isModuleEnabled("stock", { stock: false })).toBe(true);
    expect(isModuleEnabled("expiry_rx_safeguards", { expiry_rx_safeguards: false })).toBe(true);
    expect(validateToggle("audit", false, {})).toMatch(/cannot be turned off/);
  });

  it("requires setup before enabling integrations", () => {
    expect(validateToggle("sms_receipt", true, {})).toMatch(/needs setup/);
    expect(validateToggle("sms_receipt", true, {}, { sms_receipt: "ready" })).toBeNull();
  });

  it("blocks LATER modules", () => {
    expect(validateToggle("ecommerce", true, {})).toMatch(/later phase/);
  });

  it("enforces dependencies in both directions", () => {
    expect(isModuleEnabled("qr_receipt", {})).toBe(true);
    expect(validateToggle("prescription_attachments", true, {})).toBeNull();
    expect(validateToggle("cash_closing", false, {})).toBeNull();
  });

  it("has unique keys and valid dependencies", () => {
    const keys = MODULES.map((m) => m.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const mod of MODULES) for (const dep of mod.dependsOn) expect(keys).toContain(dep);
  });
});

describe("module registry mirrored in the database", () => {
  it("has the same keys, defaults and safeguards as the settings migration", async () => {
    const { readFileSync } = await import("node:fs");
    const sql = readFileSync("supabase/migrations/20261205100200_settings.sql", "utf8");
    const rows = [...sql.matchAll(/\('(\w+)', '[^']*', '(CORE|READY|LATER)', (true|false), (true|false), (\d+), '\{([^}]*)\}', (true|false)\)/g)];
    expect(rows.length).toBe(MODULES.length);
    for (const m of MODULES) {
      const row = rows.find((r) => r[1] === m.key);
      expect(row, m.key).toBeDefined();
      expect(row![2]).toBe(m.delivery);
      expect(row![3] === "true").toBe(m.defaultEnabled);
      expect(row![4] === "true").toBe(m.mandatory);
      expect(row![6].split(",").filter(Boolean)).toEqual(m.dependsOn);
      expect(row![7] === "true").toBe(m.needsSetup);
    }
  });
});
