import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui/states";
import { requirePermission } from "@/features/identity/context";
import { getStoredSettings } from "@/features/settings/workspace";
import { createClient } from "@/lib/supabase/server";
import { PolicyForm, type PolicyField } from "./form";

export const metadata: Metadata = { title: "Sales & inventory policies" };

export default function PoliciesPage() {
  return (
    <>
      <PageHeader
        eyebrow="Studio"
        title="Sales & inventory policies"
        description="Set business-wide values, then tighten them for a branch or role. For limits, the strictest value always applies."
      />
      <Suspense fallback={<div className="skeleton h-96" />}>
        <Content />
      </Suspense>
    </>
  );
}

const FIELDS: PolicyField[] = [
  { key: "inventory.expiry_warning_days", label: "Expiry warning", unit: "days before expiry", min: 0, max: 365, step: 1, defaultValue: 90, branch: true, role: false, rule: "Earliest warning wins" },
  { key: "inventory.low_stock_default", label: "Default low-stock level", unit: "base units", min: 0, max: 100000, step: 1, defaultValue: 10, branch: true, role: false, rule: "Branch value replaces the business value" },
  { key: "sales.default_discount_pct", label: "Default discount", unit: "%", min: 0, max: 100, step: 0.5, defaultValue: 0, branch: true, role: false, rule: "Lowest wins" },
  { key: "sales.max_discount_pct", label: "Maximum discount without approval", unit: "%", min: 0, max: 100, step: 0.5, defaultValue: 10, branch: true, role: true, rule: "Lowest wins" },
  { key: "sales.special_discount_daily_count", label: "Special discounts per employee per day", unit: "per day", min: 0, max: 1000, step: 1, defaultValue: 5, branch: true, role: true, rule: "Lowest wins" },
];

async function Content() {
  const { membership } = await requirePermission("studio.policies.manage");
  const supabase = await createClient();
  const [stored, roles] = await Promise.all([
    getStoredSettings(membership.org_id),
    supabase.from("roles").select("id, key, name, rank").eq("org_id", membership.org_id).order("rank"),
  ]);
  const roleRows = (roles.data ?? []) as { id: string; key: string; name: string; rank: number }[];
  const values: Record<string, string> = {};
  for (const s of stored) {
    const role = roleRows.find((r) => r.id === s.role_id);
    const name = s.branch_id ? `s:${s.key}:branch:${s.branch_id}` : role ? `s:${s.key}:role:${role.key}` : `s:${s.key}`;
    values[name] = String(s.value);
  }
  return (
    <PolicyForm
      fields={FIELDS}
      values={values}
      branches={membership.branches.map((b) => ({ id: b.id, name: b.name }))}
      roles={roleRows.filter((r) => r.key !== "owner").map((r) => ({ key: r.key, name: r.name }))}
    />
  );
}
