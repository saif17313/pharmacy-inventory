import { Suspense } from "react";
import { Shell, ShellSkeleton } from "@/components/layout/shell";

export default function WorkspaceLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
