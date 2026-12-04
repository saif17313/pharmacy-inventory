"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { Notice } from "@/components/ui/states";
import { createOrganization } from "@/features/studio/actions";

export function OnboardingForm() {
  const [state, action, pending] = useActionState(createOrganization, undefined);
  return (
    <form action={action} className="surface space-y-5 p-6" noValidate>
      {state?.error ? <Notice tone="danger" title={state.error} /> : null}
      <TextField label="Pharmacy name" name="name" required placeholder="e.g. Shifa Pharmacy" error={state?.fieldErrors?.name} />
      <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
        <TextField label="First branch" name="branch_name" defaultValue="Main Branch" required error={state?.fieldErrors?.branch_name} />
        <TextField
          label="Branch code"
          name="branch_code"
          defaultValue="MAIN"
          required
          hint="A–Z, 0–9"
          error={state?.fieldErrors?.branch_code}
          className="uppercase"
        />
      </div>
      <p className="text-xs text-muted">Currency BDT, time zone Asia/Dhaka. Both can be reviewed in the Studio.</p>
      <Button type="submit" size="lg" className="w-full" loading={pending}>
        Create pharmacy
      </Button>
    </form>
  );
}
