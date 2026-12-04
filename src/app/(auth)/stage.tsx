import { Wordmark } from "@/components/brand/logo";

const rows = [
  { label: "Napa 500 mg · Tablet", meta: "Lot B2411 · Rack A-02", qty: "177" },
  { label: "Seclo 20 mg · Capsule", meta: "Lot S0925 · Rack B-01", qty: "64" },
  { label: "Fexo 120 mg · Tablet", meta: "Lot F1126 · Rack A-04", qty: "210" },
];

/**
 * Cinematic but calm login stage: stacked panels in CSS perspective (no WebGL, no video).
 * Content is synthetic and decorative (aria-hidden); it does not represent real stock.
 */
export function AuthStage() {
  return (
    <aside
      aria-hidden
      className="relative hidden overflow-hidden border-r border-line bg-surface-2 lg:flex lg:flex-col lg:justify-between lg:p-12"
    >
      <div className="hairline-grid absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
      <Wordmark className="relative" />

      <div className="stage relative mx-auto h-[360px] w-[360px]">
        <div className="stage-stack absolute inset-0">
          <div className="stage-layer" style={{ transform: "translateZ(-80px)", opacity: 0.45 }} />
          <div className="stage-layer" style={{ transform: "translateZ(-40px)", opacity: 0.7 }} />
          <div className="stage-layer flex flex-col gap-3 p-6" style={{ transform: "translateZ(0)" }}>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted">Stock · FEFO</span>
              <span className="rounded-full bg-ink px-2 py-0.5 text-[10px] font-medium text-canvas">Live ledger</span>
            </div>
            {rows.map((r) => (
              <div key={r.label} className="flex items-center justify-between rounded-xl border border-line bg-surface px-3 py-2.5">
                <div>
                  <p className="text-[12px] font-semibold text-ink">{r.label}</p>
                  <p className="text-[10px] text-muted">{r.meta}</p>
                </div>
                <span className="num text-[15px] font-semibold text-ink">{r.qty}</span>
              </div>
            ))}
          </div>
          <div
            className="stage-layer flex flex-col justify-center gap-1 px-5"
            style={{ inset: "auto", top: "-28px", right: "-56px", width: "190px", height: "92px", transform: "translateZ(90px)" }}
          >
            <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted">Today · Gross sales</span>
            <span className="num text-[24px] font-semibold tracking-[-0.03em] text-ink">৳48,210</span>
          </div>
        </div>
      </div>

      <div className="relative max-w-md space-y-2">
        <p className="text-[26px] font-semibold leading-tight tracking-[-0.03em] text-ink">
          Every tablet, every taka, accounted for.
        </p>
        <p className="text-sm text-muted">
          Lot-level stock, honest receipts and owner controls built for pharmacies in Bangladesh.
        </p>
      </div>
    </aside>
  );
}
