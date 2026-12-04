"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { Notice } from "@/components/ui/states";
import { updatePassword } from "@/features/identity/actions";

export default function UpdatePasswordPage() {
  const [state, action, pending] = useActionState(updatePassword, undefined);
  return (
    <div className="space-y-8">
      <h1 className="text-[32px] font-semibold leading-tight tracking-[-0.035em]">Choose a new password</h1>
      <form action={action} className="space-y-5" noValidate>
        {state?.error ? <Notice tone="danger" title={state.error} /> : null}
        <TextField label="New password" name="password" type="password" autoComplete="new-password" required error={state?.fieldErrors?.password} />
        <TextField label="Repeat password" name="confirm" type="password" autoComplete="new-password" required error={state?.fieldErrors?.confirm} />
        <Button type="submit" size="lg" className="w-full" loading={pending}>
          Save password
        </Button>
      </form>
    </div>
  );
}
