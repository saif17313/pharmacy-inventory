"use client";

import { RotateCcw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";

export default function WorkspaceError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <EmptyState
      icon={<TriangleAlert className="size-5" aria-hidden />}
      title="Something went wrong loading this page"
      description={
        <>
          Nothing was saved or changed. Try again; if it keeps happening, share this reference with support:{" "}
          <code className="text-ink">{error.digest ?? "n/a"}</code>
        </>
      }
      action={
        <Button variant="secondary" onClick={reset}>
          <RotateCcw className="size-4" aria-hidden /> Try again
        </Button>
      }
    />
  );
}
