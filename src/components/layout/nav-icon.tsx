import { BarChart3, Bell, Boxes, Home, LayoutGrid, Receipt, ScanLine, SlidersHorizontal, Wallet } from "lucide-react";
import type { NavIcon as NavIconKey } from "@/features/navigation/nav";

const icons = {
  home: Home,
  sell: ScanLine,
  catalog: LayoutGrid,
  inventory: Boxes,
  purchases: Receipt,
  alerts: Bell,
  reports: BarChart3,
  studio: SlidersHorizontal,
  finance: Wallet,
} as const;

export function NavIcon({ name, className }: { name: NavIconKey; className?: string }) {
  const Icon = icons[name];
  return <Icon aria-hidden className={className ?? "size-[18px]"} strokeWidth={1.75} />;
}
