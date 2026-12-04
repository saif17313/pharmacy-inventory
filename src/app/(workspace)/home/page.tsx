import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowUpRight, Check, Circle, ShieldCheck, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PageHeader, SkeletonBlock } from "@/components/ui/states";
import { requireWorkspace } from "@/features/identity/context";
import { can } from "@/features/identity/permissions";
import { createClient } from "@/lib/supabase/server";
import { businessDate, formatDateTime } from "@/lib/format";
import { MODULES } from "@/features/settings/modules";

export const metadata: Metadata = { title: "Home" };

export default function HomePage() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <HomeContent />
    </Suspense>
  );
}

async function HomeContent() {
  const { user, membership } = await requireWorkspace();
  const isOwnerView = can(membership.permissions, "studio.team.view");
  const firstName = (user.display_name ?? "").split(" ")[0] || "there";
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={`${membership.role_name} · Business date ${businessDate()}`}
        title={`Good to see you, ${firstName}.`}
        description={
          isOwnerView
            ? "Your pharmacy at a glance. Sales, stock and cash modules switch on as each phase ships."
            : "Your workspace. Selling and stock tools appear here as they are enabled for your role."
        }
      />
      {isOwnerView ? <OwnerSnapshot orgId={membership.org_id} canAudit={can(membership.permissions, "audit.view")} /> : <EmployeeHome permissions={membership.permissions} />}
    </div>
  );
}

async function OwnerSnapshot({ orgId, canAudit }: { orgId: string; canAudit: boolean }) {
  const supabase = await createClient();
  const [team, branches, audit] = await Promise.all([
    supabase.rpc("list_team", { p_org: orgId }),
    supabase.from("branches").select("id", { count: "exact", head: true }).eq("org_id", orgId).eq("is_active", true),
    canAudit
      ? supabase.from("audit_logs").select("id, action, entity_type, occurred_at").eq("org_id", orgId).order("occurred_at", { ascending: false }).limit(6)
      : Promise.resolve({ data: [] as { id: number; action: string; entity_type: string; occurred_at: string }[] }),
  ]);
  const members = (team.data?.members ?? []) as { status: string }[];
  const invitations = (team.data?.invitations ?? []) as unknown[];
  const activeMembers = members.filter((m) => m.status === "active").length;
  const optionalOn = MODULES.filter((m) => !m.mandatory && m.defaultEnabled).length;

  const setup = [
    { label: "Create your pharmacy and first branch", done: (branches.count ?? 0) > 0, href: "/studio/general" },
    { label: "Invite at least one employee", done: activeMembers + invitations.length > 1, href: "/studio/team" },
    { label: "Review what each role can do", done: false, href: "/studio/permissions" },
    { label: "Add companies, categories and products", done: false, href: null, phase: 2 },
    { label: "Receive your first purchase", done: false, href: null, phase: 3 },
  ];

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <section aria-labelledby="kpi" className="grid gap-4 sm:grid-cols-3 lg:col-span-3">
        <h2 id="kpi" className="sr-only">Snapshot</h2>
        <Kpi label="Active team members" value={activeMembers} foot={`${invitations.length} pending invitation${invitations.length === 1 ? "" : "s"}`} />
        <Kpi label="Active branches" value={branches.count ?? 0} foot="Multi-branch ready" />
        <Kpi label="Optional modules on" value={optionalOn} foot="SMS and barcode are off" />
      </section>

      <section className="surface p-5 lg:col-span-2" aria-labelledby="setup">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="setup" className="text-[15px] font-semibold">Setup</h2>
          <Badge>{setup.filter((s) => s.done).length} of {setup.length}</Badge>
        </div>
        <ol className="divide-y divide-line">
          {setup.map((s) => (
            <li key={s.label} className="flex items-center gap-3 py-3">
              {s.done ? (
                <span className="grid size-6 place-items-center rounded-full bg-ink text-canvas"><Check className="size-3.5" aria-hidden /></span>
              ) : (
                <Circle className="size-6 text-line-strong" aria-hidden strokeWidth={1.5} />
              )}
              <span className={s.done ? "flex-1 text-sm text-muted line-through" : "flex-1 text-sm text-ink"}>
                {s.label}
                <span className="sr-only">{s.done ? " (done)" : " (to do)"}</span>
              </span>
              {s.href && !s.done ? (
                <Link href={s.href} className="inline-flex items-center gap-1 text-sm font-medium text-ink underline-offset-4 hover:underline">
                  Open <ArrowUpRight className="size-3.5" aria-hidden />
                </Link>
              ) : "phase" in s && s.phase ? (
                <Badge>Phase {s.phase}</Badge>
              ) : null}
            </li>
          ))}
        </ol>
      </section>

      <section className="surface p-5" aria-labelledby="activity">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="activity" className="text-[15px] font-semibold">Recent activity</h2>
          {canAudit ? (
            <Link href="/studio/audit" className="text-sm text-muted hover:text-ink">All</Link>
          ) : null}
        </div>
        {audit.data && audit.data.length > 0 ? (
          <ul className="space-y-3">
            {audit.data.map((a) => (
              <li key={a.id} className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
                <div className="min-w-0">
                  <p className="truncate text-sm text-ink">{a.action.replace(/[._]/g, " ")}</p>
                  <p className="text-xs text-muted">{formatDateTime(a.occurred_at)}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">No activity you can see yet.</p>
        )}
      </section>
    </div>
  );
}

function Kpi({ label, value, foot }: { label: string; value: number; foot: string }) {
  return (
    <div className="surface relative overflow-hidden p-5">
      <p className="text-sm text-muted">{label}</p>
      <p className="num mt-2 text-[40px] font-semibold leading-none tracking-[-0.04em] text-ink">{value}</p>
      <p className="mt-3 text-xs text-muted">{foot}</p>
    </div>
  );
}

function EmployeeHome({ permissions }: { permissions: string[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <section className="surface p-5">
        <div className="flex items-center gap-2">
          <Users className="size-4 text-muted" aria-hidden />
          <h2 className="text-[15px] font-semibold">What you can do</h2>
        </div>
        <ul className="mt-4 flex flex-wrap gap-2">
          {permissions.map((p) => (
            <li key={p}><Badge>{p}</Badge></li>
          ))}
        </ul>
      </section>
      <section className="surface p-5">
        <h2 className="text-[15px] font-semibold">Shift and sales</h2>
        <p className="mt-2 text-sm text-muted">
          Starting a shift, selling and your discount quota arrive with the POS (Phase 4) and cash shifts (Phase 5).
        </p>
      </section>
    </div>
  );
}

function HomeSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <SkeletonBlock className="h-4 w-48" />
      <SkeletonBlock className="h-9 w-80" />
      <div className="grid gap-4 sm:grid-cols-3">
        <SkeletonBlock className="h-32" />
        <SkeletonBlock className="h-32" />
        <SkeletonBlock className="h-32" />
      </div>
    </div>
  );
}
