import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui/states";
import { requirePermission } from "@/features/identity/context";
import { NAV_ITEMS } from "@/features/navigation/nav";
import { HIDEABLE_PAGES } from "@/features/settings/pages";
import { getStoredSettings } from "@/features/settings/workspace";
import { createClient } from "@/lib/supabase/server";
import { AppearanceForm } from "./form";

export const metadata: Metadata = { title: "Appearance & pages" };

export default function AppearancePage() {
  return (
    <>
      <PageHeader
        eyebrow="Studio"
        title="Appearance & pages"
        description="Choose the default look and language, and which pages appear in navigation. Studio and Home are always shown."
      />
      <Suspense fallback={<div className="skeleton h-96" />}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  const { membership } = await requirePermission("studio.appearance.manage");
  const supabase = await createClient();
  const [stored, roles] = await Promise.all([
    getStoredSettings(membership.org_id),
    supabase.from("roles").select("id, key, name, rank").eq("org_id", membership.org_id).order("rank"),
  ]);
  const roleRows = (roles.data ?? []) as { id: string; key: string; name: string; rank: number }[];
  const business = (key: string) => stored.find((s) => s.key === key && !s.branch_id && !s.role_id)?.value;
  const hiddenByRole: Record<string, string[]> = {};
  for (const s of stored) {
    if (s.key !== "pages.hidden" || !s.role_id) continue;
    const role = roleRows.find((r) => r.id === s.role_id);
    if (role) hiddenByRole[role.key] = Array.isArray(s.value) ? (s.value as string[]) : [];
  }
  const pages = HIDEABLE_PAGES.map((key) => ({ key, label: NAV_ITEMS.find((n) => n.key === key)?.label ?? key }));
  return (
    <AppearanceForm
      theme={(business("appearance.theme_default") as string | undefined) ?? "light"}
      locale={(business("appearance.locale_default") as string | undefined) ?? "en"}
      hidden={(business("pages.hidden") as string[] | undefined) ?? []}
      hiddenByRole={hiddenByRole}
      pages={pages}
      roles={roleRows.filter((r) => r.key !== "owner").map((r) => ({ key: r.key, name: r.name }))}
    />
  );
}
