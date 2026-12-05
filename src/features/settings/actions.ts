"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireWorkspace } from "@/features/identity/context";
import { createClient } from "@/lib/supabase/server";
import type { ModuleKey } from "./modules";

export type SettingsState = { error?: string; success?: string } | undefined;

function dbMessage(error: { code?: string; message: string } | null): string {
  if (!error) return "Something went wrong.";
  if (["42501", "22023", "23505", "23503", "40001", "P0001"].includes(error.code ?? "")) return error.message;
  return "The change could not be saved. Nothing was changed. Try again.";
}

export async function setModule(_: SettingsState, formData: FormData): Promise<SettingsState> {
  const { membership } = await requireWorkspace();
  const parsed = z
    .object({ key: z.string().regex(/^[a-z_]+$/), enabled: z.enum(["true", "false"]), version: z.coerce.number().int().positive().optional() })
    .safeParse({ ...Object.fromEntries(formData), version: formData.get("version") || undefined });
  if (!parsed.success) return { error: "That change could not be read. Reload and try again." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_module_enabled", {
    p_org: membership.org_id,
    p_key: parsed.data.key as ModuleKey,
    p_enabled: parsed.data.enabled === "true",
    p_expected_version: parsed.data.version ?? null,
  });
  if (error) return { error: dbMessage(error) };
  revalidatePath("/", "layout");
  return { success: parsed.data.enabled === "true" ? "Turned on." : "Turned off." };
}

const settingInput = z.object({
  key: z.string().regex(/^[a-z]+(\.[a-z_]+)+$/),
  /** JSON text of the value; empty means "clear this override". */
  value: z.string(),
  branch_id: z.uuid().optional(),
  role_key: z.string().regex(/^[a-z_]+$/).optional(),
});

/** Saves one or more settings from a form. Field names: s:<key>[:branch:<id>|:role:<key>] with JSON values. */
export async function saveSettings(_: SettingsState, formData: FormData): Promise<SettingsState> {
  const { membership } = await requireWorkspace();
  const supabase = await createClient();
  const entries: z.infer<typeof settingInput>[] = [];
  const lists = new Map<string, string[]>();
  for (const [name, raw] of formData.entries()) {
    if (typeof raw !== "string" || !name.startsWith("s:")) continue;
    const [, key, scope, scopeId] = name.split(":");
    if (name.endsWith("[]")) {
      const k = name.slice(0, -2);
      lists.set(k, [...(lists.get(k) ?? []), raw]);
      continue;
    }
    entries.push({ key, value: raw, branch_id: scope === "branch" ? scopeId : undefined, role_key: scope === "role" ? scopeId : undefined });
  }
  // Checkbox lists: a hidden "s:key:...:list" marker makes an empty selection save as [].
  for (const [name, raw] of formData.entries()) {
    if (typeof raw !== "string" || !name.startsWith("l:")) continue;
    const field = "s:" + name.slice(2);
    const [, key, scope, scopeId] = field.split(":");
    const list = lists.get(field) ?? [];
    entries.push({
      key,
      // An empty list at branch/role level clears the override instead of storing [].
      value: list.length === 0 && scope ? "" : JSON.stringify(list),
      branch_id: scope === "branch" ? scopeId : undefined,
      role_key: scope === "role" ? scopeId : undefined,
    });
  }

  // A checkbox sends a hidden "false" and then "true"; keep only the last value per field so nothing is saved twice.
  const latest = new Map(entries.map((e) => [`${e.key}|${e.branch_id ?? ""}|${e.role_key ?? ""}`, e]));
  for (const e of latest.values()) {
    const parsed = settingInput.safeParse(e);
    if (!parsed.success) return { error: "A value could not be read. Reload and try again." };
    let value: unknown = null;
    if (parsed.data.value.trim() !== "") {
      try {
        value = JSON.parse(parsed.data.value);
      } catch {
        return { error: "Enter numbers without letters or symbols." };
      }
    }
    const { error } = await supabase.rpc("configure_setting", {
      p_org: membership.org_id,
      p_key: parsed.data.key,
      p_value: value,
      p_branch_id: parsed.data.branch_id ?? null,
      p_role_key: parsed.data.role_key ?? null,
      p_expected_version: null,
    });
    if (error) return { error: dbMessage(error) };
  }
  revalidatePath("/", "layout");
  return { success: "Saved. The change applies right away and is in the audit log." };
}

const attributeSchema = z.object({
  id: z.uuid().optional().or(z.literal("").transform(() => undefined)),
  key: z.string().trim().regex(/^[a-z][a-z0-9_]{1,39}$/, "Use lowercase letters, digits and _"),
  label: z.string().trim().min(1, "Enter a label").max(80),
  data_type: z.enum(["text", "number", "boolean", "select"]),
  options: z.string().optional(),
  is_active: z.boolean(),
  version: z.coerce.number().int().positive().optional(),
});

export async function saveAttribute(_: SettingsState, formData: FormData): Promise<SettingsState> {
  const { membership } = await requireWorkspace();
  const parsed = attributeSchema.safeParse({
    ...Object.fromEntries(formData),
    // A hidden "false" plus a checkbox "true": checked when any value is "true"; new fields default to active.
    is_active: formData.getAll("is_active").length === 0 || formData.getAll("is_active").includes("true"),
    version: formData.get("version") || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the field." };
  const d = parsed.data;
  const options = (d.options ?? "").split(/[\n,]/).map((x) => x.trim()).filter(Boolean);
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_attribute_definition", {
    p_org: membership.org_id,
    p_id: d.id ?? null,
    p_key: d.key,
    p_label: d.label,
    p_data_type: d.data_type,
    p_options: options,
    p_is_active: d.is_active,
    p_expected_version: d.version ?? null,
  });
  if (error) return { error: dbMessage(error) };
  revalidatePath("/studio/catalog");
  revalidatePath("/catalog", "layout");
  return { success: d.id ? "Field saved." : `${d.label} added to product forms.` };
}
