import type { Permission } from "@/features/identity/permissions";

export type NavIcon = "home" | "sell" | "catalog" | "inventory" | "purchases" | "alerts" | "reports" | "studio" | "finance";

export type NavItem = {
  key: string;
  label: string;
  href: string;
  icon: NavIcon;
  /** Any one of these grants visibility. */
  anyOf: Permission[];
  /** Phase in which the route ships (V4 §11). Routes from later phases are hidden, never dead links. */
  phase: number;
  mobile?: boolean;
};

export const CURRENT_PHASE = 2;

export const NAV_ITEMS: NavItem[] = [
  { key: "home", label: "Home", href: "/home", icon: "home", anyOf: [], phase: 1, mobile: true },
  { key: "pos", label: "Sell", href: "/pos", icon: "sell", anyOf: ["pos.sell"], phase: 4, mobile: true },
  { key: "catalog", label: "Catalog", href: "/catalog", icon: "catalog", anyOf: ["catalog.view"], phase: 2 },
  { key: "inventory", label: "Inventory", href: "/inventory", icon: "inventory", anyOf: ["inventory.view"], phase: 3, mobile: true },
  { key: "purchases", label: "Purchases", href: "/purchases", icon: "purchases", anyOf: ["inventory.receive"], phase: 3 },
  { key: "finance", label: "Finance", href: "/finance", icon: "finance", anyOf: ["finance.view", "finance.shift"], phase: 5 },
  { key: "alerts", label: "Alerts", href: "/alerts", icon: "alerts", anyOf: ["alerts.view"], phase: 7, mobile: true },
  { key: "reports", label: "Reports", href: "/reports", icon: "reports", anyOf: ["sales.view_all", "finance.view"], phase: 7 },
  { key: "studio", label: "Control Studio", href: "/studio", icon: "studio", anyOf: ["studio.access"], phase: 1, mobile: true },
];

/** Navigation for a member: their permissions, the shipped phase, minus pages the owner hid (Home and Studio never hide). */
export function visibleNav(permissions: readonly string[], phase: number = CURRENT_PHASE, hidden: readonly string[] = []): NavItem[] {
  return NAV_ITEMS.filter(
    (item) =>
      item.phase <= phase &&
      (item.anyOf.length === 0 || item.anyOf.some((p) => permissions.includes(p))) &&
      (item.key === "home" || item.key === "studio" || !hidden.includes(item.key)),
  );
}
