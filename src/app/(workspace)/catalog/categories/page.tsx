import type { Metadata } from "next";
import { Suspense } from "react";
import { FolderTree } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PageHeader } from "@/components/ui/states";
import { requirePermission } from "@/features/identity/context";
import { can } from "@/features/identity/permissions";
import { createClient } from "@/lib/supabase/server";
import { CategoryEditor } from "./forms";

export const metadata: Metadata = { title: "Categories" };

export default function CategoriesPage() {
  return (
    <>
      <PageHeader eyebrow="Catalog" title="Categories" description="For example Medicine › Tablet, or Skincare › Lotion. Up to 4 levels." />
      <Suspense fallback={<div className="skeleton h-80" />}>
        <Content />
      </Suspense>
    </>
  );
}

type Cat = { id: string; name: string; parent_id: string | null; sort: number; is_active: boolean; version: number; products: { count: number }[] };

async function Content() {
  const { membership } = await requirePermission("catalog.view");
  const manage = can(membership.permissions, "catalog.manage");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select("id, name, parent_id, sort, is_active, version, products(count)")
    .eq("org_id", membership.org_id)
    .order("sort")
    .order("name");
  if (error) throw new Error(error.message);
  const cats = (data ?? []) as unknown as Cat[];
  const children = (parent: string | null) => cats.filter((c) => c.parent_id === parent);
  const flat: { cat: Cat; depth: number }[] = [];
  const walk = (parent: string | null, depth: number) => {
    for (const c of children(parent)) {
      flat.push({ cat: c, depth });
      if (depth < 4) walk(c.id, depth + 1);
    }
  };
  walk(null, 0);
  const options = flat.map(({ cat, depth }) => ({ id: cat.id, name: `${"— ".repeat(depth)}${cat.name}` }));

  return (
    <div className="space-y-6">
      {manage ? (
        <section className="surface p-5 sm:p-6" aria-labelledby="add-cat">
          <h2 id="add-cat" className="mb-4 text-[15px] font-semibold">Add a category</h2>
          <CategoryEditor parents={options} />
        </section>
      ) : null}
      <section className="surface overflow-hidden" aria-labelledby="cat-list">
        <div className="flex items-center justify-between px-5 pt-5">
          <h2 id="cat-list" className="text-[15px] font-semibold">All categories</h2>
          <Badge>{cats.length}</Badge>
        </div>
        {flat.length === 0 ? (
          <EmptyState icon={<FolderTree className="size-5" aria-hidden />} title="No categories yet" description="Start with Medicine, then add Tablet, Syrup and so on inside it." />
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {flat.map(({ cat, depth }) => (
              <li key={cat.id} className="px-5 py-3" style={{ paddingLeft: `${20 + depth * 20}px` }}>
                <details>
                  <summary className="flex cursor-pointer list-none items-center gap-3">
                    <span className="flex-1 font-medium">{cat.name}</span>
                    <span className="text-sm text-muted">{cat.products?.[0]?.count ?? 0} products</span>
                    {!cat.is_active ? <Badge tone="warning">Hidden</Badge> : null}
                  </summary>
                  {manage ? (
                    <div className="mt-3 border-t border-line pt-3">
                      <CategoryEditor category={cat} parents={options.filter((o) => o.id !== cat.id)} />
                    </div>
                  ) : null}
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
