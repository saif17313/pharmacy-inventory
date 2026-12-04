import Link from "next/link";
import { Compass } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-5">
      <EmptyState
        icon={<Compass className="size-5" aria-hidden />}
        title="This page doesn't exist"
        description="It may have moved, or it belongs to a module that is not available yet."
        action={<Link href="/home" className={buttonClasses("secondary")}>Go home</Link>}
      />
    </main>
  );
}
