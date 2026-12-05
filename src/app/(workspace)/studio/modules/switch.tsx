"use client";

import { useActionState } from "react";
import { setModule } from "@/features/settings/actions";
import { cn } from "@/lib/cn";

export function ModuleSwitch({ moduleKey, name, enabled, version }: { moduleKey: string; name: string; enabled: boolean; version: number | null }) {
  const [state, action, pending] = useActionState(setModule, undefined);
  return (
    <form action={action} className="flex flex-col items-end gap-1">
      <input type="hidden" name="key" value={moduleKey} />
      <input type="hidden" name="enabled" value={String(!enabled)} />
      {version ? <input type="hidden" name="version" value={version} /> : null}
      <button
        type="submit"
        role="switch"
        aria-checked={enabled}
        aria-label={`${name}: ${enabled ? "on" : "off"}`}
        disabled={pending}
        className={cn(
          "relative h-7 w-12 rounded-full border transition-colors duration-150 disabled:opacity-60",
          enabled ? "border-ink bg-ink" : "border-line-strong bg-sunken",
        )}
      >
        <span className={cn("absolute top-0.5 size-[22px] rounded-full bg-surface shadow-e1 transition-[left] duration-150", enabled ? "left-[22px]" : "left-0.5")} />
      </button>
      {state?.error ? <p role="alert" className="max-w-60 text-right text-xs text-danger">{state.error}</p> : null}
    </form>
  );
}
