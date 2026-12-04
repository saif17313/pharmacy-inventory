import type { Metadata } from "next";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/states";
import { requirePermission } from "@/features/identity/context";
import { can } from "@/features/identity/permissions";
import { createClient } from "@/lib/supabase/server";
import { BranchForm, OrganizationForm } from "./forms";

export const metadata: Metadata = { title: "Business & branch" };

export default function GeneralPage() {
  return (
    <>
      <PageHeader eyebrow="Studio" title="Business & branch" description="Name, currency, time zone, branches and counters." />
      <Suspense fallback={<div className="skeleton h-80" />}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  const { membership } = await requirePermission("studio.access");
  const editable = can(membership.permissions, "studio.business.manage");
  const supabase = await createClient();
  const [{ data: org }, { data: branches }] = await Promise.all([
    supabase.from("organizations").select("id, name, legal_name, timezone, currency, version").eq("id", membership.org_id).single(),
    supabase
      .from("branches")
      .select("id, code, name, address, phone, is_active, counters(id, code, label, status)")
      .eq("org_id", membership.org_id)
      .order("code"),
  ]);
  if (!org) return null;

  return (
    <div className="space-y-6">
      <section className="surface p-5 sm:p-6" aria-labelledby="org-h">
        <h2 id="org-h" className="mb-5 text-[15px] font-semibold">Organization</h2>
        <OrganizationForm org={org} editable={editable} />
        <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-5 text-sm">
          <div>
            <dt className="text-muted">Currency</dt>
            <dd className="font-medium">{org.currency}</dd>
          </div>
          <div>
            <dt className="text-muted">Business time zone</dt>
            <dd className="font-medium">{org.timezone}</dd>
          </div>
        </dl>
      </section>

      <section className="surface p-5 sm:p-6" aria-labelledby="branches-h">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="branches-h" className="text-[15px] font-semibold">Branches</h2>
          <Badge>{branches?.length ?? 0}</Badge>
        </div>
        <ul className="divide-y divide-line">
          {(branches ?? []).map((b) => (
            <li key={b.id} className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium text-ink">
                  {b.name} <span className="ml-1 font-mono text-xs text-muted">{b.code}</span>
                </p>
                <p className="text-sm text-muted">{[b.address, b.phone].filter(Boolean).join(" · ") || "No address yet"}</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(b.counters ?? []).map((c) => (
                  <Badge key={c.id}>{c.label}</Badge>
                ))}
                {!b.is_active ? <Badge tone="warning">Inactive</Badge> : null}
              </div>
            </li>
          ))}
        </ul>
        {editable ? (
          <details className="group mt-4 rounded-[var(--radius-control)] border border-line">
            <summary className="flex h-11 cursor-pointer items-center px-4 text-sm font-medium">Add a branch</summary>
            <div className="border-t border-line p-4">
              <BranchForm />
            </div>
          </details>
        ) : null}
      </section>
    </div>
  );
}
