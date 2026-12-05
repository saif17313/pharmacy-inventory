"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/states";
import { saveSettings } from "@/features/settings/actions";

export type PolicyField = {
  key: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  branch: boolean;
  role: boolean;
  rule: string;
};

const input =
  "num h-10 w-28 rounded-[10px] border border-line-strong bg-surface px-3 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25";

export function PolicyForm({
  fields,
  values,
  branches,
  roles,
}: {
  fields: PolicyField[];
  values: Record<string, string>;
  branches: { id: string; name: string }[];
  roles: { key: string; name: string }[];
}) {
  const [state, action, pending] = useActionState(saveSettings, undefined);
  return (
    <form action={action} className="space-y-6" noValidate>
      {state?.error ? <Notice tone="danger" title={state.error} /> : null}
      {state?.success ? <Notice tone="success" title={state.success} /> : null}
      {fields.map((f) => (
        <fieldset key={f.key} className="surface space-y-4 p-5 sm:p-6">
          <legend className="sr-only">{f.label}</legend>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[15px] font-semibold">{f.label}</p>
              <p className="text-sm text-muted">{f.rule}. Default {f.defaultValue} {f.unit}.</p>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <span className="sr-only">{f.label}, whole business</span>
              <input name={`s:${f.key}`} type="number" inputMode="decimal" min={f.min} max={f.max} step={f.step}
                defaultValue={values[`s:${f.key}`] ?? f.defaultValue} required className={input} />
              <span className="text-muted">{f.unit}</span>
            </label>
          </div>
          {(f.branch && branches.length > 0) || f.role ? (
            <details className="rounded-[var(--radius-control)] border border-line px-4 py-3">
              <summary className="cursor-pointer text-sm font-medium">Different value for a branch or role</summary>
              <p className="mt-2 text-xs text-muted">Leave empty to use the business value.</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {f.branch
                  ? branches.map((b) => (
                      <label key={b.id} className="flex items-center justify-between gap-3 text-sm">
                        <span>Branch: {b.name}</span>
                        <input name={`s:${f.key}:branch:${b.id}`} type="number" inputMode="decimal" min={f.min} max={f.max} step={f.step}
                          defaultValue={values[`s:${f.key}:branch:${b.id}`] ?? ""} placeholder="—" className={input} />
                      </label>
                    ))
                  : null}
                {f.role
                  ? roles.map((r) => (
                      <label key={r.key} className="flex items-center justify-between gap-3 text-sm">
                        <span>Role: {r.name}</span>
                        <input name={`s:${f.key}:role:${r.key}`} type="number" inputMode="decimal" min={f.min} max={f.max} step={f.step}
                          defaultValue={values[`s:${f.key}:role:${r.key}`] ?? ""} placeholder="—" className={input} />
                      </label>
                    ))
                  : null}
              </div>
            </details>
          ) : null}
        </fieldset>
      ))}
      <div className="flex justify-end">
        <Button type="submit" loading={pending}>Save policies</Button>
      </div>
    </form>
  );
}
