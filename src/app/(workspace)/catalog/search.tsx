"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { AlertTriangle, PackageSearch, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/states";
import { searchCatalog } from "@/features/catalog/actions";
import type { SearchResult } from "@/features/catalog/schema";
import { cn } from "@/lib/cn";

type Row = Pick<SearchResult, "id" | "sku" | "name" | "strength" | "dosage_form" | "variant" | "is_active" | "rx_class" | "manufacturer" | "category"> & {
  strength_mismatch?: boolean;
  tier?: number;
};
type Option = { id: string; name: string };

export function CatalogSearch({
  recent,
  manufacturers,
  categories,
  canManage,
}: {
  recent: Row[];
  manufacturers: Option[];
  categories: Option[];
  canManage: boolean;
}) {
  const [query, setQuery] = useState("");
  const [manufacturerId, setManufacturerId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [includeInactive, setIncludeInactive] = useState(false);
  const [results, setResults] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const seq = useRef(0);

  useEffect(() => {
    const q = query.trim();
    if (!q) return;
    const mine = ++seq.current;
    const t = window.setTimeout(() => {
      startTransition(async () => {
        const res = await searchCatalog({
          query: q,
          mode: "catalog",
          manufacturerId: manufacturerId || undefined,
          categoryId: categoryId || undefined,
          includeInactive,
        });
        if (mine !== seq.current) return; // a newer search replaced this one
        setResults(res.results);
        setError(res.error ?? null);
      });
    }, 200);
    return () => window.clearTimeout(t);
  }, [query, manufacturerId, categoryId, includeInactive]);

  const searching = query.trim().length > 0;
  const rows = searching ? (results ?? []) : recent;
  const shownError = searching ? error : null;

  return (
    <div className="space-y-4">
      <div className="surface flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
        <label className="relative flex-1">
          <span className="sr-only">Search products</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="napa 500, paracetamol, NAPA500…"
            autoComplete="off"
            className="h-11 w-full rounded-[var(--radius-control)] border border-line-strong bg-surface pl-10 pr-3.5 text-[15px] text-ink placeholder:text-muted/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
          />
        </label>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <label className="sr-only" htmlFor="f-man">Manufacturer</label>
          <select id="f-man" value={manufacturerId} onChange={(e) => setManufacturerId(e.target.value)} className="h-11 min-w-0 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm sm:w-48">
            <option value="">All companies</option>
            {manufacturers.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
          <label className="sr-only" htmlFor="f-cat">Category</label>
          <select id="f-cat" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="h-11 min-w-0 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm sm:w-40">
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
        <label className="flex items-center gap-2 whitespace-nowrap px-1 text-sm text-muted">
          <input type="checkbox" checked={includeInactive} onChange={(e) => setIncludeInactive(e.target.checked)} className="size-4 accent-[var(--ink)]" />
          Show archived
        </label>
      </div>

      <section className="surface overflow-hidden" aria-live="polite" aria-busy={pending}>
        <div className="flex items-center justify-between border-b border-line px-5 py-3">
          <h2 className="text-sm font-semibold">{searching ? "Results" : "Recently changed"}</h2>
          {pending ? <span className="text-xs text-muted">Searching…</span> : <Badge>{rows.length}</Badge>}
        </div>
        {shownError ? <p role="alert" className="px-5 py-4 text-sm text-danger">{shownError}</p> : null}
        {rows.length === 0 ? (
          <EmptyState
            icon={<PackageSearch className="size-5" aria-hidden />}
            title={searching ? "No matching product" : "No products yet"}
            description={
              searching
                ? "Check the spelling or strength. If the product is new, add it, but search first so you don't create a duplicate."
                : "Add your first product. Create the company and category on the way if you need to."
            }
            action={
              canManage ? (
                <Link href="/catalog/new" className="text-sm font-medium text-ink underline underline-offset-4">Add product</Link>
              ) : undefined
            }
          />
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/catalog/${r.id}`}
                  className={cn("flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-surface-2", !r.is_active && "opacity-60")}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold text-ink">
                      {r.name}
                      {r.strength ? <span className="font-normal text-ink-2"> {r.strength}</span> : null}
                      {r.dosage_form ? <span className="font-normal text-muted"> · {r.dosage_form}</span> : null}
                      {r.variant ? <span className="font-normal text-muted"> · {r.variant}</span> : null}
                    </p>
                    <p className="truncate text-sm text-muted">
                      {[r.manufacturer, r.category, r.sku].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
                    {r.strength_mismatch ? (
                      <Badge tone="warning">
                        <AlertTriangle className="size-3" aria-hidden /> Different strength
                      </Badge>
                    ) : null}
                    {r.rx_class !== "none" ? <Badge tone="accent">{r.rx_class === "rx" ? "Rx" : "Controlled"}</Badge> : null}
                    {!r.is_active ? <Badge>Archived</Badge> : null}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
