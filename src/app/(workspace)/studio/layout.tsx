import { Suspense } from "react";
import { requirePermission } from "@/features/identity/context";
import { CURRENT_PHASE } from "@/features/navigation/nav";
import { STUDIO_AREAS, isAreaLive } from "@/features/studio/areas";
import { StudioNav } from "./studio-nav";

export default function StudioLayout({ children }: LayoutProps<"/studio">) {
  return (
    <Suspense fallback={<div className="skeleton h-10 w-full" />}>
      <StudioFrame>{children}</StudioFrame>
    </Suspense>
  );
}

async function StudioFrame({ children }: { children: React.ReactNode }) {
  const { membership } = await requirePermission("studio.access");
  const areas = STUDIO_AREAS.filter((a) => isAreaLive(a, CURRENT_PHASE) && membership.permissions.includes(a.permission));
  return (
    <div className="grid gap-6 lg:grid-cols-[200px_1fr] lg:gap-10">
      <div className="lg:sticky lg:top-24 lg:self-start">
        <p className="mb-3 hidden text-xs font-medium uppercase tracking-[0.14em] text-muted lg:block">Control Studio</p>
        <StudioNav areas={areas.map(({ key, label, href }) => ({ key, label, href }))} />
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
