import { cn } from "@/lib/cn";

/** Original wordmark: a precision "plus" cut from a rounded square. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("size-8", className)}>
      <rect x="1" y="1" width="30" height="30" rx="9" fill="currentColor" />
      <path d="M13.5 8h5v5.5H24v5h-5.5V24h-5v-5.5H8v-5h5.5z" fill="var(--canvas)" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 text-ink", className)}>
      <LogoMark />
      <span className="text-[15px] font-semibold tracking-[-0.02em]">
        Smart Pharmacy <span className="text-muted">OS</span>
      </span>
    </span>
  );
}
