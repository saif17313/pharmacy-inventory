"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { Notice } from "@/components/ui/states";
import { signUp } from "@/features/identity/actions";

export function SignupForm() {
  const [state, action, pending] = useActionState(signUp, undefined);
  if (state?.success) return <Notice tone="success" title="Almost there">{state.success}</Notice>;
  return (
    <form action={action} className="space-y-5" noValidate>
      {state?.error ? <Notice tone="danger" title={state.error} /> : null}
      <TextField label="Your name" name="display_name" autoComplete="name" required error={state?.fieldErrors?.display_name} />
      <TextField label="E-mail" name="email" type="email" autoComplete="email" inputMode="email" required error={state?.fieldErrors?.email} />
      <TextField
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        hint="At least 8 characters."
        error={state?.fieldErrors?.password}
      />
      <Button type="submit" size="lg" className="w-full" loading={pending}>
        Create account
      </Button>
    </form>
  );
}
