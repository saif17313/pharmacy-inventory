import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ScrollText } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/states";
import { requirePermission } from "@/features/identity/context";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Audit log" };
const PAGE = 50;

export default function AuditPage({ searchParams }: PageProps<"/studio/audit">) {
  return (
    <>
      <PageHeader eyebrow="Studio" title="Audit log" description="Append-only. Entries cannot be edited or deleted, by anyone. Secret-like values are redacted." />
      <Suspense fallback={<div className="skeleton h-96" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/studio/audit">["searchParams"] }) {
  const { membership } = await requirePermission("audit.view");
  const before = Number((await searchParams).before);
  const supabase = await createClient();
  let query = supabase
    .from("audit_logs")
    .select("id, action, entity_type, entity_id, actor_id, occurred_at, after_data")
    .eq("org_id", membership.org_id)
    .order("id", { ascending: false })
    .limit(PAGE);
  if (Number.isFinite(before) && before > 0) query = query.lt("id", before);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  const rows = data ?? [];
  const actorIds = [...new Set(rows.map((r) => r.actor_id).filter(Boolean))] as string[];
  const { data: people } = actorIds.length
    ? await supabase.from("profiles").select("id, display_name, email").in("id", actorIds)
    : { data: [] };
  const nameOf = new Map((people ?? []).map((p) => [p.id, p.display_name ?? p.email]));

  if (rows.length === 0) {
    return <EmptyState icon={<ScrollText className="size-5" aria-hidden />} title="No entries" description="Changes made in the Studio appear here." />;
  }
  return (
    <div className="space-y-4">
      <ol className="surface divide-y divide-line">
        {rows.map((r) => (
          <li key={r.id} className="grid gap-1 px-5 py-3.5 sm:grid-cols-[180px_1fr_auto] sm:items-center sm:gap-4">
            <span className="num text-xs text-muted">{formatDateTime(r.occurred_at)}</span>
            <span className="min-w-0 text-sm">
              <span className="font-medium text-ink">{r.action}</span>
              <span className="text-muted"> · {r.actor_id ? nameOf.get(r.actor_id) ?? "Unknown user" : "System"}</span>
            </span>
            <span className="num font-mono text-[11px] text-muted">#{r.id}</span>
          </li>
        ))}
      </ol>
      {rows.length === PAGE ? (
        <div className="flex justify-center">
          <Link href={`/studio/audit?before=${rows[rows.length - 1].id}`} className={buttonClasses("secondary")}>
            Older entries
          </Link>
        </div>
      ) : null}
    </div>
  );
}
