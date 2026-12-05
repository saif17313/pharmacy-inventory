"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

const TABS = [
  { href: "/catalog", label: "Products" },
  { href: "/catalog/companies", label: "Companies" },
  { href: "/catalog/categories", label: "Categories" },
];

export function CatalogTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Catalog" className="-mx-4 mb-6 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="flex gap-1.5">
        {TABS.map((t) => {
          const active =
            t.href === "/catalog"
              ? pathname === "/catalog" || pathname === "/catalog/new" || /^\/catalog\/[0-9a-f-]{36}$/.test(pathname)
              : pathname.startsWith(t.href);
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-9 items-center whitespace-nowrap rounded-full px-3.5 text-sm font-medium",
                  active ? "bg-ink text-canvas" : "text-muted hover:bg-sunken hover:text-ink",
                )}
              >
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
