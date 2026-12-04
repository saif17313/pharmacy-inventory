"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { Notice } from "@/components/ui/states";
import { signIn } from "@/features/identity/actions";

export function LoginForm() {
  const params = useSearchParams();
  const [state, action, pending] = useActionState(signIn, undefined);
  const linkError = params.get("error") === "link";

  return (
    <form action={action} className="space-y-5" noValidate>
      {linkError ? (
        <Notice tone="warning" title="That link has expired or was already used">Sign in, or request a new link.</Notice>
      ) : null}
      {state?.error ? <Notice tone="danger" title={state.error} /> : null}
      <input type="hidden" name="next" value={params.get("next") ?? ""} />
      <TextField label="E-mail" name="email" type="email" autoComplete="email" inputMode="email" required error={state?.fieldErrors?.email} />
      <TextField
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        error={state?.fieldErrors?.password}
        hint={
          <Link href="/reset-password" className="underline underline-offset-4">
            Forgot password?
          </Link>
        }
      />
      <Button type="submit" size="lg" className="w-full" loading={pending}>
        Sign in
      </Button>
    </form>
  );
}
