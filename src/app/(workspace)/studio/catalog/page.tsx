import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ListPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PageHeader } from "@/components/ui/states";
import { requirePermission } from "@/features/identity/context";
import { getStoredSettings } from "@/features/settings/workspace";
import { createClient } from "@/lib/supabase/server";
import { AttributeEditor, RequireManufacturerForm, type Attribute } from "./forms";

export const metadata: Metadata = { title: "Catalog setup" };

const TYPE_LABEL: Record<Attribute["data_type"], string> = { text: "Text", number: "Number", boolean: "Yes / no", select: "Choice" };

export default function StudioCatalogPage() {
  return (
    <>
      <PageHeader
        eyebrow="Studio"
        title="Catalog setup"
        description="Extra product fields and catalog rules. Companies and categories are edited in the catalog itself."
      />
      <Suspense fallback={<div className="skeleton h-96" />}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  const { membership } = await requirePermission("catalog.manage");
  const supabase = await createClient();
  const [attrs, stored] = await Promise.all([
    supabase
      .from("attribute_definitions")
      .select("id, key, label, data_type, options, is_active, version")
      .eq("org_id", membership.org_id)
      .order("label"),
    getStoredSettings(membership.org_id),
  ]);
  if (attrs.error) throw new Error(attrs.error.message);
  const rows = (attrs.data ?? []) as Attribute[];
  const requireManufacturer = stored.find((s) => s.key === "catalog.require_manufacturer" && !s.branch_id && !s.role_id)?.value === true;

  return (
    <div className="space-y-6">
      <section className="surface flex flex-wrap items-center gap-3 p-5 sm:p-6" aria-label="Catalog shortcuts">
        <p className="flex-1 text-sm text-muted">Manage manufacturers, suppliers and categories where staff use them.</p>
        <Link href="/catalog/companies" className="rounded-full border border-line px-3.5 py-2 text-sm font-medium hover:bg-sunken">Companies</Link>
        <Link href="/catalog/categories" className="rounded-full border border-line px-3.5 py-2 text-sm font-medium hover:bg-sunken">Categories</Link>
      </section>

      <section className="surface p-5 sm:p-6" aria-labelledby="rules">
        <h2 id="rules" className="mb-4 text-[15px] font-semibold">Rules</h2>
        <RequireManufacturerForm checked={requireManufacturer} />
      </section>

      <section className="surface p-5 sm:p-6" aria-labelledby="add-attr">
        <h2 id="add-attr" className="text-[15px] font-semibold">Add a product field</h2>
        <p className="mb-4 text-sm text-muted">For example storage temperature, pack colour or import permit number.</p>
        <AttributeEditor />
      </section>

      <section className="surface overflow-hidden" aria-labelledby="attr-list">
        <div className="flex items-center justify-between px-5 pt-5">
          <h2 id="attr-list" className="text-[15px] font-semibold">Product fields</h2>
          <Badge>{rows.length}</Badge>
        </div>
        {rows.length === 0 ? (
          <EmptyState icon={<ListPlus className="size-5" aria-hidden />} title="No extra fields yet" description="Products use the standard fields until you add one above." />
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {rows.map((a) => (
              <li key={a.id} className="px-5 py-3">
                <details>
                  <summary className="flex cursor-pointer list-none items-center gap-3">
                    <span className="flex-1 font-medium">{a.label}</span>
                    <span className="font-mono text-xs text-muted">{a.key}</span>
                    <Badge>{TYPE_LABEL[a.data_type]}</Badge>
                    {a.is_active ? null : <Badge tone="warning">Hidden</Badge>}
                  </summary>
                  <div className="pt-4">
                    <AttributeEditor attribute={a} />
                  </div>
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
