import { Wrench } from "lucide-react";
import { EmptyState } from "@/components/ui/states";

export const metadata = { title: "Setup required" };

export default function SetupRequiredPage() {
  return (
    <main className="grid min-h-dvh place-items-center px-5">
      <EmptyState
        icon={<Wrench className="size-5" aria-hidden />}
        title="Supabase is not configured"
        description="Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (see .env.example), then restart the app."
      />
    </main>
  );
}
