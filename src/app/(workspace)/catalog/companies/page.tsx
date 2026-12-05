import type { Metadata } from "next";
import { Suspense } from "react";
import { Building2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PageHeader } from "@/components/ui/states";
import { COMPANY_ROLE_LABELS, type CompanyRole } from "@/features/catalog/schema";
import { requirePermission } from "@/features/identity/context";
import { can } from "@/features/identity/permissions";
import { createClient } from "@/lib/supabase/server";
import { CompanyEditor, SupplierEditor } from "./forms";

export const metadata: Metadata = { title: "Companies" };

export default function CompaniesPage() {
  return (
    <>
      <PageHeader
        eyebrow="Catalog"
        title="Companies"
        description="Manufacturers make the medicine; suppliers sell it to you. One company can be both."
      />
      <Suspense fallback={<div className="skeleton h-80" />}>
        <Content />
      </Suspense>
    </>
  );
}

type Company = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  is_active: boolean;
  version: number;
  company_roles: { role_type: CompanyRole }[];
  suppliers: { id: string; contact_name: string | null; phone: string | null; payment_terms: string | null; credit_days: number | null; lead_days: number | null; notes: string | null; status: "active" | "inactive"; version: number }[];
  products: { count: number }[];
};

async function Content() {
  const { membership } = await requirePermission("catalog.view");
  const manage = can(membership.permissions, "catalog.manage");
  const manageSuppliers = can(membership.permissions, "suppliers.manage");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("companies")
    .select("id, name, phone, email, address, is_active, version, company_roles(role_type), suppliers(*), products:products!products_org_id_manufacturer_id_fkey(count)")
    .eq("org_id", membership.org_id)
    .order("name");
  if (error) throw new Error(error.message);
  const companies = (data ?? []) as unknown as Company[];

  return (
    <div className="space-y-6">
      {manage ? (
        <section className="surface p-5 sm:p-6" aria-labelledby="add-co">
          <h2 id="add-co" className="mb-4 text-[15px] font-semibold">Add a company</h2>
          <CompanyEditor />
        </section>
      ) : null}
      <section className="surface overflow-hidden" aria-labelledby="co-list">
        <div className="flex items-center justify-between px-5 pt-5">
          <h2 id="co-list" className="text-[15px] font-semibold">All companies</h2>
          <Badge>{companies.length}</Badge>
        </div>
        {companies.length === 0 ? (
          <EmptyState icon={<Building2 className="size-5" aria-hidden />} title="No companies yet" description="Add the manufacturers and suppliers you buy from." />
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {companies.map((c) => {
              const roles = c.company_roles.map((r) => r.role_type);
              const supplier = c.suppliers[0];
              return (
                <li key={c.id} className="px-5 py-4">
                  <details className="group">
                    <summary className="flex cursor-pointer list-none items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{c.name}</p>
                        <p className="truncate text-sm text-muted">
                          {[c.products?.[0]?.count ? `${c.products[0].count} products` : null, c.phone, supplier?.payment_terms].filter(Boolean).join(" · ") || "No details yet"}
                        </p>
                      </div>
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {roles.map((r) => <Badge key={r}>{COMPANY_ROLE_LABELS[r]}</Badge>)}
                        {!c.is_active ? <Badge tone="warning">Inactive</Badge> : null}
                      </div>
                    </summary>
                    {manage || (manageSuppliers && roles.includes("supplier")) ? (
                      <div className="mt-4 space-y-5 border-t border-line pt-4">
                        {manage ? <CompanyEditor company={{ ...c, roles }} /> : null}
                        {roles.includes("supplier") && manageSuppliers ? (
                          <div>
                            <h3 className="mb-3 text-sm font-semibold">Supplier terms</h3>
                            <SupplierEditor companyId={c.id} supplier={supplier} />
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </details>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
