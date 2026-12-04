import type { Metadata } from "next";
import Link from "next/link";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Create account" };

export default function SignupPage() {
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-[32px] font-semibold leading-tight tracking-[-0.035em]">Create your account</h1>
        <p className="text-[15px] text-muted">
          Owners create the pharmacy after signing in. Employees: use the e-mail your owner invited, and you join automatically.
        </p>
      </div>
      <SignupForm />
      <p className="text-sm text-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-ink underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </div>
  );
}
