"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

export function StudioNav({ areas }: { areas: { key: string; label: string; href: string }[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Control Studio" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="flex gap-1.5 pb-1 lg:flex-col">
        <li>
          <Link
            href="/studio"
            aria-current={pathname === "/studio" ? "page" : undefined}
            className={cn(
              "flex h-9 items-center whitespace-nowrap rounded-full px-3.5 text-sm font-medium lg:rounded-[10px]",
              pathname === "/studio" ? "bg-ink text-canvas" : "text-muted hover:bg-sunken hover:text-ink",
            )}
          >
            Overview
          </Link>
        </li>
        {areas.map((a) => {
          const active = pathname.startsWith(a.href);
          return (
            <li key={a.key}>
              <Link
                href={a.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-9 items-center whitespace-nowrap rounded-full px-3.5 text-sm font-medium lg:rounded-[10px]",
                  active ? "bg-ink text-canvas" : "text-muted hover:bg-sunken hover:text-ink",
                )}
              >
                {a.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
