import type { Metadata } from "next";
import { Lock, Plug } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Notice, PageHeader } from "@/components/ui/states";
import { MODULES, type ModuleDefinition } from "@/features/settings/modules";

export const metadata: Metadata = { title: "Modules" };

function Status({ m }: { m: ModuleDefinition }) {
  if (m.mandatory) return <Badge tone="accent"><Lock className="size-3" aria-hidden /> Always on</Badge>;
  if (m.delivery === "LATER") return <Badge>Later phase</Badge>;
  if (m.needsSetup) return <Badge tone="warning"><Plug className="size-3" aria-hidden /> Off · setup required</Badge>;
  return m.defaultEnabled ? <Badge tone="success">On by default</Badge> : <Badge>Off by default</Badge>;
}

export default function ModulesPage() {
  const groups: { title: string; items: ModuleDefinition[] }[] = [
    { title: "Mandatory safeguards", items: MODULES.filter((m) => m.mandatory) },
    { title: "Core modules", items: MODULES.filter((m) => !m.mandatory && m.delivery === "CORE") },
    { title: "Integration-ready (connect later)", items: MODULES.filter((m) => m.delivery === "READY") },
    { title: "Later expansion", items: MODULES.filter((m) => m.delivery === "LATER") },
  ];
  return (
    <>
      <PageHeader
        eyebrow="Studio"
        title="Modules"
        description="Turning a module off hides its screens and blocks new actions on the server. History is never deleted."
      />
      <div className="mb-6">
        <Notice title="Read-only in Phase 1">
          These are the defaults every new pharmacy starts with. Switching modules on and off, with dependency checks and audit, arrives in Phase 2.
        </Notice>
      </div>
      <div className="space-y-8">
        {groups.map((g) => (
          <section key={g.title} aria-labelledby={`g-${g.title}`}>
            <h2 id={`g-${g.title}`} className="mb-3 text-xs font-medium uppercase tracking-[0.14em] text-muted">{g.title}</h2>
            <ul className="surface divide-y divide-line">
              {g.items.map((m) => (
                <li key={m.key} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-medium text-ink">{m.name}</p>
                    <p className="text-sm text-muted">{m.description}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge>Phase {m.phase}</Badge>
                    <Status m={m} />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
