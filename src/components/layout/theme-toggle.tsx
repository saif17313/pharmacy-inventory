"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import { cn } from "@/lib/cn";

type Theme = "light" | "dark" | "system";
const KEY = "spos-theme";

function apply(theme: Theme) {
  const dark = theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
}

const listeners = new Set<() => void>();
function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}
function read(): Theme {
  return (localStorage.getItem(KEY) as Theme | null) ?? ((document.documentElement.dataset.orgTheme as Theme | undefined) ?? "light");
}

/** Applies the pharmacy's default theme (Studio > Appearance) for people who have not picked their own on this device. */
export function OrgThemeDefault({ theme }: { theme: Theme }) {
  useEffect(() => {
    document.documentElement.dataset.orgTheme = theme;
    if (!localStorage.getItem(KEY)) apply(theme);
    listeners.forEach((l) => l());
  }, [theme]);
  return null;
}

export function ThemeToggle({ className }: { className?: string }) {
  const theme = useSyncExternalStore(subscribe, read, () => "light" as Theme);
  const set = (t: Theme) => {
    localStorage.setItem(KEY, t);
    apply(t);
    listeners.forEach((l) => l());
  };
  const options: { value: Theme; label: string; Icon: typeof Sun }[] = [
    { value: "light", label: "Light", Icon: Sun },
    { value: "dark", label: "Dark", Icon: Moon },
    { value: "system", label: "System", Icon: Monitor },
  ];
  return (
    <div role="radiogroup" aria-label="Theme" className={cn("inline-flex rounded-full border border-line bg-sunken p-0.5", className)}>
      {options.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={theme === value}
          aria-label={label}
          title={label}
          onClick={() => set(value)}
          className={cn(
            "grid size-8 place-items-center rounded-full text-muted transition-colors",
            theme === value && "bg-surface text-ink shadow-e1",
          )}
        >
          <Icon className="size-4" strokeWidth={1.75} aria-hidden />
        </button>
      ))}
    </div>
  );
}
