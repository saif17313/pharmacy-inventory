"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { Notice } from "@/components/ui/states";
import { addBranch, updateOrganization } from "@/features/studio/actions";

type Org = { name: string; legal_name: string | null; version: number };

export function OrganizationForm({ org, editable }: { org: Org; editable: boolean }) {
  const [state, action, pending] = useActionState(updateOrganization, undefined);
  return (
    <form action={action} className="space-y-4" noValidate>
      {state?.error ? <Notice tone="danger" title={state.error} /> : null}
      {state?.success ? <Notice tone="success" title={state.success} /> : null}
      <input type="hidden" name="version" value={org.version} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Pharmacy name" name="name" defaultValue={org.name} disabled={!editable} required error={state?.fieldErrors?.name} />
        <TextField label="Legal name" name="legal_name" defaultValue={org.legal_name ?? ""} disabled={!editable} optional error={state?.fieldErrors?.legal_name} />
      </div>
      {editable ? (
        <div className="flex justify-end">
          <Button type="submit" loading={pending}>Save details</Button>
        </div>
      ) : (
        <p className="text-sm text-muted">Only roles with “Edit organization” can change these.</p>
      )}
    </form>
  );
}

export function BranchForm() {
  const [state, action, pending] = useActionState(addBranch, undefined);
  return (
    <form action={action} className="space-y-4" noValidate>
      {state?.error ? <Notice tone="danger" title={state.error} /> : null}
      {state?.success ? <Notice tone="success" title={state.success} /> : null}
      <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
        <TextField label="Branch name" name="name" required error={state?.fieldErrors?.name} />
        <TextField label="Code" name="code" required className="uppercase" error={state?.fieldErrors?.code} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Address" name="address" optional error={state?.fieldErrors?.address} />
        <TextField label="Phone" name="phone" type="tel" inputMode="tel" optional error={state?.fieldErrors?.phone} />
      </div>
      <div className="flex justify-end">
        <Button type="submit" loading={pending}>Add branch</Button>
      </div>
    </form>
  );
}
