"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { Notice } from "@/components/ui/states";
import { saveAttribute, saveSettings } from "@/features/settings/actions";

export type Attribute = {
  id: string;
  key: string;
  label: string;
  data_type: "text" | "number" | "boolean" | "select";
  options: string[];
  is_active: boolean;
  version: number;
};

export function AttributeEditor({ attribute }: { attribute?: Attribute }) {
  const [state, action, pending] = useActionState(saveAttribute, undefined);
  return (
    <form action={action} className="space-y-4" noValidate key={attribute ? `${attribute.id}-${attribute.version}` : state?.success}>
      {state?.error ? <Notice tone="danger" title={state.error} /> : null}
      {state?.success ? <Notice tone="success" title={state.success} /> : null}
      {attribute ? <input type="hidden" name="id" value={attribute.id} /> : null}
      {attribute ? <input type="hidden" name="version" value={attribute.version} /> : null}
      <div className="grid gap-4 sm:grid-cols-3 sm:items-start">
        <TextField label="Label" name="label" defaultValue={attribute?.label} required />
        <TextField label="Key" name="key" defaultValue={attribute?.key} required pattern="[a-z][a-z0-9_]{1,39}"
          hint="Lowercase, for example storage_temp" />
        <SelectField label="Type" name="data_type" defaultValue={attribute?.data_type ?? "text"}>
          <option value="text">Text</option>
          <option value="number">Number</option>
          <option value="boolean">Yes / no</option>
          <option value="select">Choice from a list</option>
        </SelectField>
      </div>
      <TextField label="Choices" name="options" optional defaultValue={attribute?.options.join(", ")}
        hint="Only for a choice field. Separate with commas." />
      <div className="flex flex-wrap items-center justify-between gap-3">
        {attribute ? (
          <label className="flex items-center gap-2 text-sm">
            <input type="hidden" name="is_active" value="false" />
            <input type="checkbox" name="is_active" value="true" defaultChecked={attribute.is_active} className="size-4 accent-[var(--ink)]" />
            Shown on product forms
          </label>
        ) : <span />}
        <Button type="submit" loading={pending}>{attribute ? "Save field" : "Add field"}</Button>
      </div>
    </form>
  );
}

export function RequireManufacturerForm({ checked }: { checked: boolean }) {
  const [state, action, pending] = useActionState(saveSettings, undefined);
  return (
    <form action={action} className="flex flex-wrap items-center justify-between gap-3" noValidate>
      <label className="flex items-center gap-3 text-sm">
        <input type="hidden" name="s:catalog.require_manufacturer" value="false" />
        <input type="checkbox" name="s:catalog.require_manufacturer" value="true" defaultChecked={checked} className="size-4 accent-[var(--ink)]" />
        <span>
          <span className="font-medium">Require a manufacturer</span>
          <span className="block text-muted">New and edited medicines cannot be saved without one.</span>
        </span>
      </label>
      <Button type="submit" variant="secondary" loading={pending}>Save rule</Button>
      {state?.error ? <Notice tone="danger" title={state.error} /> : null}
      {state?.success ? <Notice tone="success" title="Rule saved." /> : null}
    </form>
  );
}
