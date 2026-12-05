import type { Metadata } from "next";
import { Suspense } from "react";
import { Lock, Plug } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Notice, PageHeader } from "@/components/ui/states";
import { requirePermission } from "@/features/identity/context";
import { can } from "@/features/identity/permissions";
import { MODULES, type ModuleDefinition } from "@/features/settings/modules";
import { getWorkspaceSettings } from "@/features/settings/workspace";
import { ModuleSwitch } from "./switch";

export const metadata: Metadata = { title: "Modules" };

export default function ModulesPage() {
  return (
    <>
      <PageHeader
        eyebrow="Studio"
        title="Modules"
        description="Turning a module off hides its screens and blocks new actions on the server. History is never deleted."
      />
      <Suspense fallback={<div className="skeleton h-96" />}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  const { membership } = await requirePermission("studio.access");
  const manage = can(membership.permissions, "studio.modules.manage");
  const settings = await getWorkspaceSettings(membership.org_id);
  const groups: { title: string; items: ModuleDefinition[] }[] = [
    { title: "Mandatory safeguards", items: MODULES.filter((m) => m.mandatory) },
    { title: "Core modules", items: MODULES.filter((m) => !m.mandatory && m.delivery === "CORE") },
    { title: "Integration-ready (connect later)", items: MODULES.filter((m) => m.delivery === "READY") },
    { title: "Later expansion", items: MODULES.filter((m) => m.delivery === "LATER") },
  ];
  return (
    <div className="space-y-8">
      {!manage ? <Notice title="Only the owner can switch modules">You can see what is on and off.</Notice> : null}
      <Notice title="SMS, barcode, printers and card terminals stay off until they are set up">
        Each one needs a provider or device that passes a test in the Integration Hub (Phase 6). Manual search and browser printing always work.
      </Notice>
      {groups.map((g) => (
        <section key={g.title} aria-labelledby={`g-${g.title}`}>
          <h2 id={`g-${g.title}`} className="mb-3 text-xs font-medium uppercase tracking-[0.14em] text-muted">{g.title}</h2>
          <ul className="surface divide-y divide-line">
            {g.items.map((m) => {
              const state = settings.modules[m.key];
              return (
                <li key={m.key} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-medium text-ink">{m.name}</p>
                    <p className="text-sm text-muted">{m.description}</p>
                    {m.dependsOn.length ? (
                      <p className="mt-0.5 text-xs text-muted">Needs {m.dependsOn.map((d) => MODULES.find((x) => x.key === d)?.name).join(", ")}</p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {m.mandatory ? (
                      <Badge tone="accent"><Lock className="size-3" aria-hidden /> Always on</Badge>
                    ) : m.delivery === "LATER" ? (
                      <Badge>Later phase</Badge>
                    ) : m.needsSetup && !state?.ready ? (
                      <Badge tone="warning"><Plug className="size-3" aria-hidden /> Off · setup required</Badge>
                    ) : manage ? (
                      <ModuleSwitch moduleKey={m.key} name={m.name} enabled={state?.enabled ?? false} version={state?.version ?? null} />
                    ) : (
                      <Badge tone={state?.enabled ? "success" : "neutral"}>{state?.enabled ? "On" : "Off"}</Badge>
                    )}
                    {m.phase > 2 && !m.mandatory && m.delivery !== "LATER" ? <Badge>Works from phase {m.phase}</Badge> : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
