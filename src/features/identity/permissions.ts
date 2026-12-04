/**
 * Code-defined permission keys. Mirrors public.permissions (migration 20261204100300).
 * A unit test checks this list and the SQL seed stay identical.
 */
export const PERMISSIONS = [
  "studio.access",
  "studio.business.manage",
  "studio.team.view",
  "studio.team.manage",
  "studio.roles.manage",
  "studio.modules.manage",
  "studio.policies.manage",
  "studio.appearance.manage",
  "studio.integrations.manage",
  "audit.view",
  "catalog.view",
  "catalog.manage",
  "inventory.view",
  "inventory.receive",
  "inventory.adjust_request",
  "inventory.adjust_approve",
  "inventory.count",
  "pos.sell",
  "pos.hold",
  "pos.discount_special",
  "pos.discount_override",
  "sales.view_own",
  "sales.view_all",
  "sales.return_request",
  "sales.return_approve",
  "finance.view",
  "finance.shift",
  "finance.expense_record",
  "finance.expense_approve",
  "reports.profit_view",
  "suppliers.manage",
  "customers.manage",
  "rx.view",
  "rx.verify",
  "alerts.view",
  "alerts.manage",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const SYSTEM_ROLES = ["owner", "manager", "pharmacist", "cashier"] as const;
export type SystemRole = (typeof SYSTEM_ROLES)[number];

export function isPermission(value: string): value is Permission {
  return (PERMISSIONS as readonly string[]).includes(value);
}

export function can(permissions: readonly string[] | undefined, required: Permission | Permission[]): boolean {
  if (!permissions) return false;
  const list = Array.isArray(required) ? required : [required];
  return list.every((p) => permissions.includes(p));
}

export function canAny(permissions: readonly string[] | undefined, options: Permission[]): boolean {
  if (!permissions) return false;
  return options.some((p) => permissions.includes(p));
}
