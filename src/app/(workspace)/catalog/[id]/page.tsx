import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { Notice, PageHeader } from "@/components/ui/states";
import { requirePermission } from "@/features/identity/context";
import { can } from "@/features/identity/permissions";
import { createClient } from "@/lib/supabase/server";
import { formatBDT, formatDateTime } from "@/lib/format";
import { loadProductOptions } from "../options";
import { ProductForm, type ProductFormValues } from "../product-form";

export const metadata: Metadata = { title: "Product" };

export default function ProductPage(props: PageProps<"/catalog/[id]">) {
  return (
    <Suspense fallback={<div className="skeleton h-96" />}>
      <Content {...props} />
    </Suspense>
  );
}

type Unit = { id: string; code: string; label: string; multiplier: number; is_base: boolean; sellable: boolean; sealed_required: boolean; is_active: boolean };
type Price = { amount: number; valid_from: string; valid_to: string | null; branch_id: string | null; unit_id: string };

async function Content({ params, searchParams }: PageProps<"/catalog/[id]">) {
  const { id } = await params;
  const { saved } = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { membership } = await requirePermission("catalog.view");
  const manage = can(membership.permissions, "catalog.manage");
  const supabase = await createClient();
  const { data: p } = await supabase
    .from("products")
    .select("*, companies:manufacturer_id(name), categories:category_id(name), product_units(*), product_aliases(alias, language), product_barcodes(code), product_prices(amount, valid_from, valid_to, branch_id, unit_id)")
    .eq("org_id", membership.org_id)
    .eq("id", id)
    .maybeSingle();
  if (!p) notFound();

  const units = ((p.product_units ?? []) as Unit[]).sort((a, b) => a.multiplier - b.multiplier);
  const prices = (p.product_prices ?? []) as Price[];
  const openPrice = (unitId: string) => prices.find((x) => x.unit_id === unitId && x.valid_to === null && x.branch_id === null);
  const aliases = (p.product_aliases ?? []) as { alias: string; language: "en" | "bn" }[];
  const title = [p.name, p.strength].filter(Boolean).join(" ");

  const header = (
    <PageHeader
      eyebrow={`Catalog · ${p.sku}`}
      title={title}
      description={[p.dosage_form, (p.companies as { name: string } | null)?.name, (p.categories as { name: string } | null)?.name].filter(Boolean).join(" · ")}
      actions={!p.is_active ? <Badge>Archived</Badge> : undefined}
    />
  );

  if (!manage) {
    return (
      <>
        {header}
        <section className="surface overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-surface-2 text-left text-xs text-muted">
              <tr><th className="px-5 py-2.5 font-medium">Unit</th><th className="px-5 py-2.5 font-medium">Contains</th><th className="px-5 py-2.5 text-right font-medium">Price</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {units.filter((u) => u.is_active).map((u) => {
                const pr = openPrice(u.id);
                return (
                  <tr key={u.id}>
                    <td className="px-5 py-3 font-medium">{u.label}</td>
                    <td className="px-5 py-3 text-muted">{u.multiplier} {units.find((x) => x.is_base)?.label}</td>
                    <td className="num px-5 py-3 text-right">{pr ? formatBDT(pr.amount) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      </>
    );
  }

  const options = await loadProductOptions(membership.org_id);
  const initial: ProductFormValues = {
    id: p.id,
    version: p.version,
    sku: p.sku,
    name: p.name,
    generic_name: p.generic_name ?? "",
    strength: p.strength ?? "",
    dosage_form: p.dosage_form ?? "",
    variant: p.variant ?? "",
    product_type: p.product_type,
    rx_class: p.rx_class,
    expiry_required: p.expiry_required,
    category_id: p.category_id ?? "",
    manufacturer_id: p.manufacturer_id ?? "",
    is_active: p.is_active,
    units: units.filter((u) => u.is_active).map((u) => ({
      code: u.code,
      label: u.label,
      multiplier: String(u.multiplier),
      sellable: u.sellable,
      sealed_required: u.sealed_required,
      locked: true,
      price: openPrice(u.id) ? Number(openPrice(u.id)!.amount).toFixed(2) : "",
    })),
    aliases: aliases.filter((a) => a.language === "en").map((a) => a.alias).join("\n"),
    aliases_bn: aliases.filter((a) => a.language === "bn").map((a) => a.alias).join("\n"),
    barcodes: ((p.product_barcodes ?? []) as { code: string }[]).map((b) => b.code).join("\n"),
    attributes: Object.fromEntries(
      Object.entries((p.attributes ?? {}) as Record<string, unknown>).map(([k, val]) => [k, val === null ? "" : String(val)]),
    ),
  };
  const history = prices
    .filter((x) => x.valid_to !== null)
    .sort((a, b) => b.valid_from.localeCompare(a.valid_from))
    .slice(0, 10);

  return (
    <>
      {header}
      {saved ? <div className="mb-6"><Notice tone="success" title="Product added. You can add more details or prices below." /></div> : null}
      <ProductForm key={`${p.id}-${p.version}`} initial={initial} {...options} />
      {history.length ? (
        <section className="surface mt-6 overflow-hidden" aria-labelledby="ph-h">
          <h2 id="ph-h" className="px-5 pt-5 text-[15px] font-semibold">Earlier prices</h2>
          <ul className="divide-y divide-line">
            {history.map((h, i) => (
              <li key={i} className="flex justify-between px-5 py-3 text-sm">
                <span>{units.find((u) => u.id === h.unit_id)?.label}</span>
                <span className="text-muted">{formatDateTime(h.valid_from)} → {formatDateTime(h.valid_to!)}</span>
                <span className="num">{formatBDT(h.amount)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
