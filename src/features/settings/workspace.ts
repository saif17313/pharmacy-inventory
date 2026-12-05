import "server-only";
import { cache } from "react";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const moduleState = z.object({
  enabled: z.boolean(),
  stored: z.boolean().nullable(),
  version: z.number().nullable(),
  ready: z.boolean(),
});

const workspaceSettingsSchema = z.object({
  effective: z.object({
    "appearance.theme_default": z.enum(["light", "dark", "system"]),
    "appearance.locale_default": z.enum(["en", "bn"]),
    "pages.hidden": z.array(z.string()),
    "inventory.expiry_warning_days": z.number(),
    "inventory.low_stock_default": z.number(),
    "sales.default_discount_pct": z.number(),
    "sales.max_discount_pct": z.number(),
    "sales.special_discount_daily_count": z.number(),
    "catalog.require_manufacturer": z.boolean(),
  }),
  modules: z.record(z.string(), moduleState),
});

export type WorkspaceSettings = z.infer<typeof workspaceSettingsSchema>;
export type SettingKey = keyof WorkspaceSettings["effective"];

/** Effective settings and module state for the signed-in member (request-scoped). */
export const getWorkspaceSettings = cache(async (orgId: string, branchId?: string): Promise<WorkspaceSettings> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_workspace_settings", { p_org: orgId, p_branch_id: branchId ?? null });
  if (error) throw new Error(`Could not load settings: ${error.message}`);
  return workspaceSettingsSchema.parse(data);
});

export type SettingRow = { key: string; branch_id: string | null; role_id: string | null; value: unknown; version: number };

/** Raw stored values (business, branch and role level) for the Studio editors. */
export async function getStoredSettings(orgId: string): Promise<SettingRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("settings").select("key, branch_id, role_id, value, version").eq("org_id", orgId);
  if (error) throw new Error(error.message);
  return (data ?? []) as SettingRow[];
}
