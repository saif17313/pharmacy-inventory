"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePermission } from "@/features/identity/context";
import { createClient } from "@/lib/supabase/server";
import { COMPANY_ROLES, checkUnits, parseTaka, productSchema, type ProductInput, type SearchResult } from "./schema";

export type CatalogState =
  | { error?: string; fieldErrors?: Record<string, string>; success?: string; duplicates?: Duplicate[]; id?: string }
  | undefined;
export type Duplicate = { id: string; sku: string; name: string; strength: string | null; dosage_form: string | null; manufacturer: string | null };

type DbError = { code?: string; message: string; hint?: string } | null;

/** Messages raised by our RPCs are written for people; anything else gets a generic message. */
function dbMessage(error: DbError): string {
  if (!error) return "Something went wrong.";
  if (["42501", "22023", "23505", "23503", "23514", "40001", "P0001"].includes(error.code ?? "")) return error.message;
  if (error.code === "23P01") return "That price period overlaps an existing price.";
  return "The change could not be saved. Nothing was changed. Try again.";
}

function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[issue.path.join(".") || "form"] ??= issue.message;
  return out;
}

// ---------------------------------------------------------------- search
const searchSchema = z.object({
  query: z.string().max(120),
  mode: z.enum(["catalog", "pos", "stock_in"]).default("catalog"),
  categoryId: z.uuid().optional(),
  manufacturerId: z.uuid().optional(),
  includeInactive: z.boolean().default(false),
});

export async function searchCatalog(input: z.input<typeof searchSchema>): Promise<{ results: SearchResult[]; error?: string }> {
  const { membership } = await requirePermission("catalog.view");
  const parsed = searchSchema.safeParse(input);
  if (!parsed.success) return { results: [], error: "Search could not run." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("search_products", {
    p_org: membership.org_id,
    p_query: parsed.data.query,
    p_mode: parsed.data.mode,
    p_limit: 15,
    p_category_id: parsed.data.categoryId ?? null,
    p_manufacturer_id: parsed.data.manufacturerId ?? null,
    p_include_inactive: parsed.data.includeInactive,
  });
  if (error) return { results: [], error: dbMessage(error) };
  return { results: (data ?? []) as SearchResult[] };
}

// ---------------------------------------------------------------- companies and suppliers
const companySchema = z.object({
  id: z.uuid().optional().or(z.literal("").transform(() => undefined)),
  name: z.string().trim().min(2, "Enter at least 2 characters").max(160),
  roles: z.array(z.enum(COMPANY_ROLES)).min(1, "Choose at least one role"),
  phone: z.string().trim().max(32).optional(),
  email: z.union([z.literal(""), z.email("Enter a valid e-mail")]).optional(),
  address: z.string().trim().max(240).optional(),
  is_active: z.boolean(),
  version: z.coerce.number().int().positive().optional(),
});

export async function saveCompany(_: CatalogState, formData: FormData): Promise<CatalogState> {
  const { membership } = await requirePermission("catalog.manage");
  const parsed = companySchema.safeParse({
    ...Object.fromEntries(formData),
    roles: formData.getAll("roles"),
    is_active: formData.get("is_active") !== "false",
    version: formData.get("version") || undefined,
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_company", {
    p_org: membership.org_id,
    p_id: d.id ?? null,
    p_name: d.name,
    p_roles: d.roles,
    p_phone: d.phone ?? null,
    p_email: d.email || null,
    p_address: d.address ?? null,
    p_is_active: d.is_active,
    p_expected_version: d.version ?? null,
  });
  if (error) return { error: dbMessage(error) };
  revalidatePath("/catalog", "layout");
  return { success: d.id ? "Company saved." : `${d.name} added.` };
}

const supplierSchema = z.object({
  company_id: z.uuid(),
  contact_name: z.string().trim().max(120).optional(),
  phone: z.string().trim().max(32).optional(),
  payment_terms: z.string().trim().max(120).optional(),
  credit_days: z.union([z.literal(""), z.coerce.number().int().min(0).max(365, "At most 365 days")]).optional(),
  lead_days: z.union([z.literal(""), z.coerce.number().int().min(0).max(365, "At most 365 days")]).optional(),
  notes: z.string().trim().max(500).optional(),
  status: z.enum(["active", "inactive"]),
  version: z.coerce.number().int().positive().optional(),
});

export async function saveSupplier(_: CatalogState, formData: FormData): Promise<CatalogState> {
  const { membership } = await requirePermission("suppliers.manage");
  const parsed = supplierSchema.safeParse({ ...Object.fromEntries(formData), version: formData.get("version") || undefined });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_supplier", {
    p_org: membership.org_id,
    p_company_id: d.company_id,
    p_contact_name: d.contact_name ?? null,
    p_phone: d.phone ?? null,
    p_payment_terms: d.payment_terms ?? null,
    p_credit_days: d.credit_days === "" || d.credit_days === undefined ? null : d.credit_days,
    p_lead_days: d.lead_days === "" || d.lead_days === undefined ? null : d.lead_days,
    p_notes: d.notes ?? null,
    p_status: d.status,
    p_expected_version: d.version ?? null,
  });
  if (error) return { error: dbMessage(error) };
  revalidatePath("/catalog/companies");
  return { success: "Supplier terms saved." };
}

// ---------------------------------------------------------------- categories
const categorySchema = z.object({
  id: z.uuid().optional().or(z.literal("").transform(() => undefined)),
  name: z.string().trim().min(1, "Enter a name").max(80),
  parent_id: z.uuid().optional().or(z.literal("").transform(() => undefined)),
  sort: z.coerce.number().int().min(0).max(9999).default(0),
  is_active: z.boolean(),
  version: z.coerce.number().int().positive().optional(),
});

export async function saveCategory(_: CatalogState, formData: FormData): Promise<CatalogState> {
  const { membership } = await requirePermission("catalog.manage");
  const parsed = categorySchema.safeParse({
    ...Object.fromEntries(formData),
    is_active: formData.get("is_active") !== "false",
    version: formData.get("version") || undefined,
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_category", {
    p_org: membership.org_id,
    p_id: d.id ?? null,
    p_name: d.name,
    p_parent_id: d.parent_id ?? null,
    p_sort: d.sort,
    p_is_active: d.is_active,
    p_expected_version: d.version ?? null,
  });
  if (error) return { error: dbMessage(error) };
  revalidatePath("/catalog", "layout");
  return { success: d.id ? "Category saved." : `${d.name} added.` };
}

// ---------------------------------------------------------------- products
export async function saveProduct(input: {
  id?: string;
  version?: number;
  allowDuplicate?: boolean;
  product: ProductInput;
}): Promise<CatalogState> {
  const { membership } = await requirePermission("catalog.manage");
  const parsed = productSchema.safeParse(input.product);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), error: "Check the highlighted fields." };
  const p = parsed.data;
  const unitProblem = checkUnits(p.units);
  if (unitProblem) return { fieldErrors: { units: unitProblem }, error: unitProblem };

  const prices: { unit_code: string; amount: number }[] = [];
  for (const row of p.prices) {
    if (!row.amount) continue;
    const amount = parseTaka(row.amount);
    if (amount === null) return { fieldErrors: { [`price.${row.unit_code}`]: "Enter an amount like 12 or 12.50" }, error: "Check the prices." };
    prices.push({ unit_code: row.unit_code, amount });
  }

  const supabase = await createClient();
  if (!input.id && !input.allowDuplicate) {
    const { data: dupes } = await supabase.rpc("find_product_duplicates", {
      p_org: membership.org_id,
      p_name: p.name,
      p_manufacturer_id: p.manufacturer_id ?? null,
      p_strength: p.strength ?? null,
      p_dosage_form: p.dosage_form ?? null,
      p_exclude_id: null,
    });
    if (dupes && dupes.length > 0) {
      return { duplicates: dupes as Duplicate[], error: "This looks like a product you already have." };
    }
  }

  const { prices: _omit, ...rest } = p;
  void _omit;
  const { data, error } = await supabase.rpc("save_product", {
    p_org: membership.org_id,
    p_id: input.id ?? null,
    p_product: rest,
    p_expected_version: input.version ?? null,
    p_allow_duplicate: input.allowDuplicate ?? false,
  });
  if (error) return { error: dbMessage(error) };
  const saved = data as { id: string; version: number; sku: string };

  // Only send prices that changed, so price history stays meaningful.
  const { data: current } = await supabase
    .from("product_prices")
    .select("amount, valid_to, branch_id, product_units!inner(code)")
    .eq("product_id", saved.id)
    .is("valid_to", null)
    .is("branch_id", null);
  const open = new Map(
    (current ?? []).map((r) => [(r.product_units as unknown as { code: string }).code, Number(r.amount)]),
  );
  for (const price of prices) {
    if (open.get(price.unit_code) === price.amount) continue;
    const { error: priceError } = await supabase.rpc("set_product_price", {
      p_org: membership.org_id,
      p_product_id: saved.id,
      p_unit_code: price.unit_code,
      p_amount: price.amount,
      p_branch_id: null,
      p_valid_from: null,
    });
    if (priceError) return { id: saved.id, error: `Product saved, but a price was not: ${dbMessage(priceError)}` };
  }

  revalidatePath("/catalog", "layout");
  return { id: saved.id, success: input.id ? "Product saved." : `${p.name} added as ${saved.sku}.` };
}
