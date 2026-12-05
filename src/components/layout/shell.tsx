import type { ReactNode } from "react";
import { Wordmark, LogoMark } from "@/components/brand/logo";
import { Badge } from "@/components/ui/badge";
import { requireWorkspace } from "@/features/identity/context";
import { CURRENT_PHASE, visibleNav } from "@/features/navigation/nav";
import { getWorkspaceSettings } from "@/features/settings/workspace";
import { STUDIO_AREAS, isAreaLive } from "@/features/studio/areas";
import { CommandButton, CommandPalette, type Command } from "./command-palette";
import { BottomNav, SidebarLinks } from "./nav-links";
import { OrgThemeDefault, ThemeToggle } from "./theme-toggle";
import { UserCard } from "./user-menu";

export async function Shell({ children }: { children: ReactNode }) {
  const { user, membership } = await requireWorkspace();
  // Navigation must still render if settings cannot load; fall back to defaults (nothing hidden, light theme).
  const settings = await getWorkspaceSettings(membership.org_id, membership.branches[0]?.id).catch(() => null);
  const items = visibleNav(membership.permissions, CURRENT_PHASE, settings?.effective["pages.hidden"] ?? []);
  const commands: Command[] = [
    ...items.map((i) => ({ id: i.key, label: i.label, group: "Go to", href: i.href })),
    ...STUDIO_AREAS.filter((a) => isAreaLive(a, CURRENT_PHASE) && membership.permissions.includes(a.permission)).map((a) => ({
      id: `studio-${a.key}`,
      label: a.label,
      group: "Studio",
      href: a.href,
      keywords: a.description,
    })),
  ];
  const branch = membership.branches[0];

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[264px_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 border-r border-line bg-surface-2 px-4 py-5 lg:flex">
        <Wordmark className="px-2" />
        <CommandButton />
        <nav aria-label="Primary" className="flex-1">
          <SidebarLinks items={items} />
        </nav>
        <div className="space-y-3">
          <ThemeToggle />
          <UserCard name={user.display_name} email={user.email} role={`${membership.role_name} · ${membership.org_name}`} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-canvas/85 px-4 backdrop-blur-md sm:px-6 lg:px-10">
          <LogoMark className="size-7 lg:hidden" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-ink">{membership.org_name}</p>
          </div>
          {membership.is_demo ? <Badge tone="warning">Demo data</Badge> : null}
          {branch ? <Badge>{branch.name}</Badge> : null}
          <div className="lg:hidden">
            <CommandButton className="w-10 justify-center px-0 [&>span]:hidden [&>kbd]:hidden" />
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-[1200px] flex-1 px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-12 lg:pt-10">
          {children}
        </main>
      </div>

      <BottomNav items={items} />
      <CommandPalette commands={commands} />
      <OrgThemeDefault theme={settings?.effective["appearance.theme_default"] ?? "light"} />
    </div>
  );
}

export function ShellSkeleton() {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[264px_1fr]" aria-busy="true" aria-label="Loading workspace">
      <aside className="hidden border-r border-line bg-surface-2 lg:block" />
      <div className="mx-auto w-full max-w-[1200px] space-y-4 px-4 pt-20 sm:px-6 lg:px-10">
        <div className="skeleton h-8 w-56" />
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="skeleton h-28" />
          <div className="skeleton h-28" />
          <div className="skeleton h-28" />
        </div>
      </div>
    </div>
  );
}
