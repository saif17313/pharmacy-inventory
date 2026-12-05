import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui/states";
import { requirePermission } from "@/features/identity/context";
import { loadProductOptions } from "../options";
import { EMPTY_PRODUCT, ProductForm } from "../product-form";

export const metadata: Metadata = { title: "Add product" };

export default function NewProductPage() {
  return (
    <>
      <PageHeader eyebrow="Catalog" title="Add product" description="One product per sellable medicine and strength. A new supplier or batch is not a new product." />
      <Suspense fallback={<div className="skeleton h-96" />}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  const { membership } = await requirePermission("catalog.manage");
  const options = await loadProductOptions(membership.org_id);
  return <ProductForm initial={EMPTY_PRODUCT} {...options} />;
}
