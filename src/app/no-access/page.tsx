import Link from "next/link";
import { Lock } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";

export const metadata = { title: "No access" };

export default function NoAccessPage() {
  return (
    <main className="grid min-h-dvh place-items-center px-5">
      <EmptyState
        icon={<Lock className="size-5" aria-hidden />}
        title="You don't have access to this page"
        description="Your role does not include this area. Ask the pharmacy owner if you need it."
        action={<Link href="/home" className={buttonClasses("secondary")}>Back to home</Link>}
      />
    </main>
  );
}
