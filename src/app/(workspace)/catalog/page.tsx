import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Plus } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/states";
import { requirePermission } from "@/features/identity/context";
import { can } from "@/features/identity/permissions";
import { createClient } from "@/lib/supabase/server";
import { CatalogSearch } from "./search";

export const metadata: Metadata = { title: "Catalog" };

export default function CatalogPage() {
  return (
    <Suspense fallback={<div className="skeleton h-96" />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const { membership } = await requirePermission("catalog.view");
  const manage = can(membership.permissions, "catalog.manage");
  const supabase = await createClient();
  const [recent, companies, categories, counts] = await Promise.all([
    supabase
      .from("products")
      .select("id, sku, name, strength, dosage_form, variant, is_active, rx_class, companies:manufacturer_id(name), categories:category_id(name)")
      .eq("org_id", membership.org_id)
      .order("updated_at", { ascending: false })
      .limit(20),
    supabase.from("companies").select("id, name, company_roles(role_type)").eq("org_id", membership.org_id).eq("is_active", true).order("name"),
    supabase.from("categories").select("id, name, parent_id").eq("org_id", membership.org_id).eq("is_active", true).order("sort").order("name"),
    supabase.from("products").select("id", { count: "exact", head: true }).eq("org_id", membership.org_id),
  ]);

  const manufacturers = (companies.data ?? [])
    .filter((c) => (c.company_roles as { role_type: string }[]).some((r) => ["manufacturer", "marketer", "importer"].includes(r.role_type)))
    .map((c) => ({ id: c.id as string, name: c.name as string }));

  const recentRows = (recent.data ?? []).map((p) => ({
    id: p.id as string,
    sku: p.sku as string,
    name: p.name as string,
    strength: p.strength as string | null,
    dosage_form: p.dosage_form as string | null,
    variant: p.variant as string | null,
    is_active: p.is_active as boolean,
    rx_class: p.rx_class as "none" | "rx" | "controlled",
    manufacturer: (p.companies as unknown as { name: string } | null)?.name ?? null,
    category: (p.categories as unknown as { name: string } | null)?.name ?? null,
  }));

  return (
    <>
      <PageHeader
        eyebrow="Catalog"
        title="Products"
        description={`${counts.count ?? 0} products. Search by name, generic, strength, company, SKU or barcode.`}
        actions={
          manage ? (
            <Link href="/catalog/new" className={buttonClasses("primary", "md")}>
              <Plus className="size-4" aria-hidden /> Add product
            </Link>
          ) : undefined
        }
      />
      <CatalogSearch
        recent={recentRows}
        manufacturers={manufacturers}
        categories={(categories.data ?? []).map((c) => ({ id: c.id as string, name: c.name as string }))}
        canManage={manage}
      />
    </>
  );
}
