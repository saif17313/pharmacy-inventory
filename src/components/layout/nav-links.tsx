"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import type { NavItem } from "@/features/navigation/nav";
import { cn } from "@/lib/cn";
import { NavIcon } from "./nav-icon";

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SidebarLinks({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const reduce = useReducedMotion();
  return (
    <ul className="flex flex-col gap-0.5">
      {items.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <li key={item.key} className="relative">
            {active ? (
              <motion.span
                layoutId="sidebar-active"
                transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 42 }}
                className="absolute inset-0 rounded-[10px] bg-surface shadow-e1 ring-1 ring-line"
              />
            ) : null}
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex h-10 items-center gap-3 rounded-[10px] px-3 text-sm font-medium transition-colors",
                active ? "text-ink" : "text-muted hover:text-ink",
              )}
            >
              <NavIcon name={item.icon} />
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function BottomNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const mobile = items.filter((i) => i.mobile).slice(0, 5);
  return (
    <nav
      aria-label="Primary"
      className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/92 backdrop-blur-md lg:hidden"
    >
      <ul className="mx-auto grid max-w-md" style={{ gridTemplateColumns: `repeat(${Math.max(mobile.length, 1)}, minmax(0, 1fr))` }}>
        {mobile.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <li key={item.key}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium",
                  active ? "text-ink" : "text-muted",
                )}
              >
                <span className={cn("grid h-7 w-12 place-items-center rounded-full transition-colors", active && "bg-sunken")}>
                  <NavIcon name={item.icon} />
                </span>
                {item.key === "studio" ? "Studio" : item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
