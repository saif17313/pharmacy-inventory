import { LogOut } from "lucide-react";
import { signOut } from "@/features/identity/actions";
import { initials } from "@/lib/format";

export function UserCard({ name, email, role }: { name: string | null; email: string | null; role: string }) {
  return (
    <div className="flex items-center gap-3 rounded-[12px] border border-line bg-surface p-2.5 shadow-e1">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ink text-xs font-semibold text-canvas">
        {initials(name ?? email)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-ink">{name ?? email}</p>
        <p className="truncate text-xs text-muted">{role}</p>
      </div>
      <form action={signOut}>
        <button
          type="submit"
          aria-label="Sign out"
          title="Sign out"
          className="grid size-9 place-items-center rounded-[10px] text-muted hover:bg-sunken hover:text-ink"
        >
          <LogOut className="size-4" aria-hidden strokeWidth={1.75} />
        </button>
      </form>
    </div>
  );
}
