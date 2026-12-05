"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { Notice } from "@/components/ui/states";
import { saveCategory } from "@/features/catalog/actions";

type Cat = { id: string; name: string; parent_id: string | null; sort: number; is_active: boolean; version: number };

export function CategoryEditor({ category, parents }: { category?: Cat; parents: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(saveCategory, undefined);
  const fe = state?.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4" noValidate key={category ? `${category.id}-${category.version}` : state?.success}>
      {state?.error ? <Notice tone="danger" title={state.error} /> : null}
      {state?.success ? <Notice tone="success" title={state.success} /> : null}
      {category ? <input type="hidden" name="id" value={category.id} /> : null}
      {category ? <input type="hidden" name="version" value={category.version} /> : null}
      <div className="grid gap-4 sm:grid-cols-[1fr_1fr_120px] sm:items-start">
        <TextField label="Name" name="name" defaultValue={category?.name} required error={fe.name} />
        <SelectField label="Inside" name="parent_id" defaultValue={category?.parent_id ?? ""} error={fe.parent_id}>
          <option value="">Top level</option>
          {parents.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </SelectField>
        <TextField label="Order" name="sort" inputMode="numeric" defaultValue={category?.sort ?? 0} error={fe.sort} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {category ? (
          <label className="flex items-center gap-2 text-sm">
            <input type="hidden" name="is_active" value="false" />
            <input type="checkbox" name="is_active" value="true" defaultChecked={category.is_active} className="size-4 accent-[var(--ink)]" />
            Shown
          </label>
        ) : <span />}
        <Button type="submit" loading={pending}>{category ? "Save category" : "Add category"}</Button>
      </div>
    </form>
  );
}
