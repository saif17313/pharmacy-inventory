import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-[32px] font-semibold leading-tight tracking-[-0.035em]">Sign in</h1>
        <p className="text-[15px] text-muted">Use the account your pharmacy owner invited.</p>
      </div>
      <Suspense>
        <LoginForm />
      </Suspense>
      <p className="text-sm text-muted">
        Setting up a new pharmacy?{" "}
        <Link href="/signup" className="font-medium text-ink underline underline-offset-4">
          Create an owner account
        </Link>
      </p>
    </div>
  );
}
