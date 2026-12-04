import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowUpRight, Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/states";
import { requirePermission } from "@/features/identity/context";
import { CURRENT_PHASE } from "@/features/navigation/nav";
import { STUDIO_AREAS, isAreaLive } from "@/features/studio/areas";

export const metadata: Metadata = { title: "Control Studio" };

export default function StudioOverview() {
  return (
    <>
      <PageHeader
        eyebrow="Control Studio"
        title="Run the pharmacy your way"
        description="Every setting is typed, permission-checked and recorded in the audit log. Areas unlock as each phase ships."
      />
      <Suspense fallback={<div className="skeleton h-64" />}>
        <Areas />
      </Suspense>
    </>
  );
}

async function Areas() {
  const { membership } = await requirePermission("studio.access");
  return (
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {STUDIO_AREAS.map((area) => {
        const live = isAreaLive(area, CURRENT_PHASE);
        const allowed = membership.permissions.includes(area.permission);
        const body = (
          <>
            <div className="flex items-start justify-between gap-3">
              <p className="text-[15px] font-semibold text-ink">{area.label}</p>
              {!live ? <Badge>Phase {area.phase}</Badge> : !allowed ? <Lock className="size-4 text-muted" aria-label="No access" /> : <ArrowUpRight className="size-4 text-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden />}
            </div>
            <p className="mt-1.5 text-sm text-muted">{area.description}</p>
          </>
        );
        return (
          <li key={area.key}>
            {live && allowed ? (
              <Link href={area.href} className="group surface block h-full p-5 transition-shadow hover:shadow-e2">
                {body}
              </Link>
            ) : (
              <div className="h-full rounded-[var(--radius-card)] border border-dashed border-line p-5 opacity-80">{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
