"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/field";
import { Notice } from "@/components/ui/states";
import { saveSettings } from "@/features/settings/actions";

type Page = { key: string; label: string };

function PageChecks({ name, pages, checked }: { name: string; pages: Page[]; checked: string[] }) {
  return (
    <>
      {/* Marker so that clearing every box saves an empty list. */}
      <input type="hidden" name={`l:${name.slice(2)}`} value="" />
      <div className="grid gap-2 sm:grid-cols-3">
        {pages.map((p) => (
          <label key={p.key} className="flex items-center gap-2 rounded-[10px] border border-line px-3 py-2 text-sm">
            <input type="checkbox" name={`${name}[]`} value={p.key} defaultChecked={checked.includes(p.key)} className="size-4 accent-[var(--ink)]" />
            Hide {p.label}
          </label>
        ))}
      </div>
    </>
  );
}

export function AppearanceForm({
  theme,
  locale,
  hidden,
  hiddenByRole,
  pages,
  roles,
}: {
  theme: string;
  locale: string;
  hidden: string[];
  hiddenByRole: Record<string, string[]>;
  pages: Page[];
  roles: { key: string; name: string }[];
}) {
  const [state, action, pending] = useActionState(saveSettings, undefined);
  return (
    <form action={action} className="space-y-6" noValidate>
      {state?.error ? <Notice tone="danger" title={state.error} /> : null}
      {state?.success ? <Notice tone="success" title={state.success} /> : null}

      <fieldset className="surface grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
        <legend className="sr-only">Defaults</legend>
        <SelectField label="Default theme" name="s:appearance.theme_default" defaultValue={JSON.stringify(theme)}
          hint="Used by anyone who has not picked a theme on their own device.">
          <option value={JSON.stringify("light")}>Light</option>
          <option value={JSON.stringify("dark")}>Dark</option>
          <option value={JSON.stringify("system")}>Match the device</option>
        </SelectField>
        <SelectField label="Default language" name="s:appearance.locale_default" defaultValue={JSON.stringify(locale)}
          hint="Bangla screens arrive in a later phase. English is used until then.">
          <option value={JSON.stringify("en")}>English</option>
          <option value={JSON.stringify("bn")}>বাংলা (Bangla)</option>
        </SelectField>
      </fieldset>

      <fieldset className="surface space-y-4 p-5 sm:p-6">
        <legend className="sr-only">Hidden pages</legend>
        <div>
          <p className="text-[15px] font-semibold">Hidden pages for everyone</p>
          <p className="text-sm text-muted">Hiding a page removes it from navigation. It does not change permissions.</p>
        </div>
        <PageChecks name="s:pages.hidden" pages={pages} checked={hidden} />
        {roles.length > 0 ? (
          <details className="rounded-[var(--radius-control)] border border-line px-4 py-3">
            <summary className="cursor-pointer text-sm font-medium">Hide more pages for a role</summary>
            <p className="mt-2 text-xs text-muted">These add to the pages hidden for everyone.</p>
            <div className="mt-3 space-y-4">
              {roles.map((r) => (
                <div key={r.key} className="space-y-2">
                  <p className="text-sm font-medium">{r.name}</p>
                  <PageChecks name={`s:pages.hidden:role:${r.key}`} pages={pages} checked={hiddenByRole[r.key] ?? []} />
                </div>
              ))}
            </div>
          </details>
        ) : null}
      </fieldset>

      <div className="flex justify-end">
        <Button type="submit" loading={pending}>Save appearance</Button>
      </div>
    </form>
  );
}
