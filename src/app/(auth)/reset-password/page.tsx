"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { Notice } from "@/components/ui/states";
import { requestPasswordReset } from "@/features/identity/actions";

export default function ResetPasswordPage() {
  const [state, action, pending] = useActionState(requestPasswordReset, undefined);
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-[32px] font-semibold leading-tight tracking-[-0.035em]">Reset password</h1>
        <p className="text-[15px] text-muted">We will e-mail you a link to choose a new password.</p>
      </div>
      {state?.success ? (
        <Notice tone="success" title="Check your inbox">{state.success}</Notice>
      ) : (
        <form action={action} className="space-y-5" noValidate>
          <TextField label="E-mail" name="email" type="email" autoComplete="email" required error={state?.fieldErrors?.email} />
          <Button type="submit" size="lg" className="w-full" loading={pending}>
            Send reset link
          </Button>
        </form>
      )}
      <Link href="/login" className="text-sm font-medium text-ink underline underline-offset-4">
        Back to sign in
      </Link>
    </div>
  );
}
