import "server-only";
import type { AttributeField } from "@/features/catalog/schema";
import { createClient } from "@/lib/supabase/server";

/** Manufacturer and category choices for product forms. */
export async function loadProductOptions(orgId: string) {
  const supabase = await createClient();
  const [companies, categories, attrs] = await Promise.all([
    supabase.from("companies").select("id, name, is_active, company_roles(role_type)").eq("org_id", orgId).order("name"),
    supabase.from("categories").select("id, name, parent_id, is_active").eq("org_id", orgId).order("sort").order("name"),
    supabase.from("attribute_definitions").select("key, label, data_type, options").eq("org_id", orgId).eq("is_active", true).order("label"),
  ]);
  const fields = (attrs.data ?? []) as AttributeField[];
  const manufacturers = (companies.data ?? [])
    .filter((c) => (c.company_roles as { role_type: string }[]).some((r) => ["manufacturer", "marketer", "importer"].includes(r.role_type)))
    .map((c) => ({ id: c.id as string, name: (c.name as string) + (c.is_active ? "" : " (inactive)") }));
  const rows = (categories.data ?? []) as { id: string; name: string; parent_id: string | null; is_active: boolean }[];
  const byId = new Map(rows.map((r) => [r.id, r]));
  const path = (r: (typeof rows)[number]): string => {
    const parts = [r.name];
    let p = r.parent_id ? byId.get(r.parent_id) : undefined;
    while (p && parts.length < 5) {
      parts.unshift(p.name);
      p = p.parent_id ? byId.get(p.parent_id) : undefined;
    }
    return parts.join(" › ");
  };
  const categoryOptions = rows
    .filter((r) => r.is_active)
    .map((r) => ({ id: r.id, name: path(r) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return { manufacturers, categories: categoryOptions, fields };
}
