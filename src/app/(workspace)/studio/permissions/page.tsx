import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui/states";
import { requirePermission } from "@/features/identity/context";
import { can } from "@/features/identity/permissions";
import { createClient } from "@/lib/supabase/server";
import { RoleEditor } from "./role-editor";

export const metadata: Metadata = { title: "Roles & permissions" };

export default function PermissionsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Studio"
        title="Roles & permissions"
        description="Permissions are enforced in the database, not just hidden in the app. The owner role always has everything."
      />
      <Suspense fallback={<div className="skeleton h-96" />}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  const { membership } = await requirePermission("studio.team.view");
  const editable = can(membership.permissions, "studio.roles.manage");
  const supabase = await createClient();
  const [{ data: roles }, { data: perms }, { data: grants }] = await Promise.all([
    supabase.from("roles").select("id, key, name, description, rank, version").eq("org_id", membership.org_id).order("rank"),
    supabase.from("permissions").select("key, area, description, is_sensitive").order("key"),
    supabase.from("role_permissions").select("role_id, permission_key").eq("org_id", membership.org_id),
  ]);
  const byRole = new Map<string, string[]>();
  for (const g of grants ?? []) byRole.set(g.role_id, [...(byRole.get(g.role_id) ?? []), g.permission_key]);

  return (
    <div className="space-y-4">
      {(roles ?? []).map((role) => (
        <RoleEditor
          key={role.id}
          role={role}
          permissions={perms ?? []}
          granted={byRole.get(role.id) ?? []}
          editable={editable && role.key !== "owner"}
        />
      ))}
    </div>
  );
}
