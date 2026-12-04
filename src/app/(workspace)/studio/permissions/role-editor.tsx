"use client";

import { ChevronDown, ShieldAlert } from "lucide-react";
import { useActionState, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/states";
import { setRolePermissions } from "@/features/studio/actions";
import { cn } from "@/lib/cn";

type Role = { id: string; key: string; name: string; description: string | null; version: number };
type Perm = { key: string; area: string; description: string; is_sensitive: boolean };

export function RoleEditor({ role, permissions, granted, editable }: { role: Role; permissions: Perm[]; granted: string[]; editable: boolean }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(setRolePermissions, undefined);
  const grouped = useMemo(() => {
    const map = new Map<string, Perm[]>();
    for (const p of permissions) map.set(p.area, [...(map.get(p.area) ?? []), p]);
    return [...map.entries()];
  }, [permissions]);
  const grantedSet = new Set(granted);

  return (
    <section className="surface overflow-hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`role-${role.id}`}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-3 px-5 py-4 text-left sm:px-6"
      >
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-ink">{role.name}</p>
          <p className="truncate text-sm text-muted">{role.description}</p>
        </div>
        <Badge>{granted.length} / {permissions.length}</Badge>
        <ChevronDown className={cn("size-4 text-muted transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open ? (
        <form id={`role-${role.id}`} action={action} className="border-t border-line px-5 py-5 sm:px-6">
          <input type="hidden" name="role_id" value={role.id} />
          <input type="hidden" name="version" value={role.version} />
          {state?.error ? <div className="mb-4"><Notice tone="danger" title={state.error} /></div> : null}
          {state?.success ? <div className="mb-4"><Notice tone="success" title={state.success} /></div> : null}
          <div className="grid gap-6 md:grid-cols-2">
            {grouped.map(([area, perms]) => (
              <fieldset key={area} className="space-y-2">
                <legend className="mb-1 text-xs font-medium uppercase tracking-[0.14em] text-muted">{area}</legend>
                {perms.map((p) => (
                  <label key={p.key} className="flex min-h-11 cursor-pointer items-start gap-3 rounded-[10px] px-2 py-2 hover:bg-sunken">
                    <input
                      type="checkbox"
                      name="permissions"
                      value={p.key}
                      defaultChecked={grantedSet.has(p.key)}
                      disabled={!editable}
                      className="mt-0.5 size-4 accent-[var(--ink)]"
                    />
                    <span className="text-sm">
                      <span className="text-ink">{p.description}</span>
                      {p.is_sensitive ? (
                        <span className="ml-1.5 inline-flex items-center gap-1 text-xs text-warning">
                          <ShieldAlert className="size-3" aria-hidden /> sensitive
                        </span>
                      ) : null}
                      <span className="block font-mono text-[11px] text-muted">{p.key}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
            ))}
          </div>
          {editable ? (
            <div className="mt-6 flex justify-end">
              <Button type="submit" loading={pending}>Save {role.name} permissions</Button>
            </div>
          ) : (
            <p className="mt-6 text-sm text-muted">
              {role.key === "owner" ? "The owner role always has every permission." : "You can view but not edit role permissions."}
            </p>
          )}
        </form>
      ) : null}
    </section>
  );
}
