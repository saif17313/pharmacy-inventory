import { Wordmark } from "@/components/brand/logo";
import { AuthStage } from "./stage";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div data-theme="light" className="grid min-h-dvh bg-surface text-ink lg:grid-cols-[1.05fr_1fr]">
      <AuthStage />
      <main className="flex min-h-dvh flex-col px-5 py-6 sm:px-10 lg:px-16">
        <div className="lg:hidden">
          <Wordmark />
        </div>
        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-10">{children}</div>
        <p className="text-center text-xs text-muted">
          Staff accounts only. Activity is logged for the pharmacy owner.
        </p>
      </main>
    </div>
  );
}
