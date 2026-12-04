import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Wordmark } from "@/components/brand/logo";
import { getUserContext } from "@/features/identity/context";
import { OnboardingForm } from "./onboarding-form";

export const metadata: Metadata = { title: "Set up your pharmacy" };

export default function OnboardingPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-10 px-5 py-8">
      <Wordmark />
      <Suspense>
        <Gate />
      </Suspense>
    </main>
  );
}

async function Gate() {
  const user = await getUserContext();
  if (!user) redirect("/login");
  if (user.memberships.length > 0) redirect("/home");
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted">Step 1 of 1</p>
        <h1 className="text-[32px] font-semibold leading-tight tracking-[-0.035em]">Set up your pharmacy</h1>
        <p className="text-[15px] text-muted">
          You become the owner. You can rename it, add branches and invite staff later in the Control Studio. If your
          employer invited you, ask them to invite <span className="font-medium text-ink">{user.email}</span> instead.
        </p>
      </div>
      <OnboardingForm />
    </div>
  );
}
