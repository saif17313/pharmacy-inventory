"use client";

import { AnimatePresence, motion, useReducedMotion, type Variants } from "motion/react";
import { useEffect, useState } from "react";
import { Wordmark } from "@/components/brand/logo";
import { cn } from "@/lib/cn";

type Row = { label: string; meta: string; value: string; tone?: "warn" | "block" | "ok" | "off" };
type Scene = {
  key: string;
  eyebrow: string;
  tag: string;
  rows: Row[];
  chip: { label: string; value: string };
  title: string;
  body: string;
};

/**
 * Synthetic, decorative feature tour for the sign-in screens (aria-hidden).
 * None of these figures are real stock, prices or patients.
 */
const SCENES: Scene[] = [
  {
    key: "stock",
    eyebrow: "Stock · FEFO",
    tag: "Live ledger",
    rows: [
      { label: "Napa 500 mg · Tablet", meta: "Lot B2411 · Rack A-02", value: "177" },
      { label: "Seclo 20 mg · Capsule", meta: "Lot S0925 · Rack B-01", value: "64" },
      { label: "Fexo 120 mg · Tablet", meta: "Lot F1126 · Rack A-04", value: "210" },
    ],
    chip: { label: "Today · Gross sales", value: "৳48,210" },
    title: "Every tablet, every taka, accounted for.",
    body: "Lot-level stock that sells the earliest expiry first, built for pharmacies in Bangladesh.",
  },
  {
    key: "pos",
    eyebrow: "Sale · Counter 1",
    tag: "Receipt",
    rows: [
      { label: "Napa 500 mg × 10", meta: "Lot B2411", value: "৳12.00" },
      { label: "Seclo 20 mg × 14", meta: "Lot S0925", value: "৳98.00" },
      { label: "Fexo 120 mg × 5", meta: "Lot F1126", value: "৳45.00" },
    ],
    chip: { label: "Total · Cash", value: "৳155.00" },
    title: "Fast checkout with exact receipts.",
    body: "Search by name or strength, pick the right unit, and stock can never go below zero.",
  },
  {
    key: "expiry",
    eyebrow: "Expiry watch",
    tag: "Blocked at POS",
    rows: [
      { label: "Ace 500 mg · Tablet", meta: "Lot A0912 · expires in 21 days", value: "Soon", tone: "warn" },
      { label: "Monas 10 mg · Tablet", meta: "Lot M0311 · expired", value: "Blocked", tone: "block" },
      { label: "Rabe 20 mg · Tablet", meta: "Lot R0705 · quarantined", value: "Blocked", tone: "block" },
    ],
    chip: { label: "Near expiry · 30 days", value: "3 lots" },
    title: "Expired stock never reaches a customer.",
    body: "Expired, recalled and quarantined lots are refused at the counter, every time.",
  },
  {
    key: "studio",
    eyebrow: "Owner Studio · Roles",
    tag: "Audited",
    rows: [
      { label: "Cashier · Sell", meta: "Main Branch", value: "On", tone: "ok" },
      { label: "Cashier · See profit", meta: "All branches", value: "Off", tone: "off" },
      { label: "Manager · Invite staff", meta: "All branches", value: "On", tone: "ok" },
    ],
    chip: { label: "Audit log", value: "Every change" },
    title: "You decide who can do what.",
    body: "Roles, branches, modules and integrations from one Studio, with every change logged.",
  },
];

const SCENE_MS = 5600;

const toneClass: Record<NonNullable<Row["tone"]>, string> = {
  warn: "bg-warning-soft text-warning",
  block: "bg-danger-soft text-danger",
  ok: "bg-ink text-canvas",
  off: "bg-sunken text-muted",
};

export function AuthStage() {
  const reduce = useReducedMotion() ?? false;
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") setIndex((i) => (i + 1) % SCENES.length);
    }, SCENE_MS);
    return () => window.clearInterval(id);
  }, []);

  const scene = SCENES[index];

  // The screen drops in from above, its lines float up one by one, then it sinks away.
  const panel: Variants = reduce
    ? { enter: { opacity: 0 }, show: { opacity: 1 }, leave: { opacity: 0 } }
    : {
        enter: { opacity: 0, y: -70, z: 70 },
        show: { opacity: 1, y: 0, z: 0, transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] } },
        leave: { opacity: 0, y: 110, z: -90, transition: { duration: 0.55, ease: [0.55, 0, 0.75, 0.2] } },
      };
  const list: Variants = { show: { transition: { staggerChildren: reduce ? 0 : 0.2, delayChildren: reduce ? 0 : 0.45 } } };
  const line: Variants = reduce
    ? { enter: { opacity: 0 }, show: { opacity: 1 } }
    : {
        enter: { opacity: 0, y: 18, scale: 0.97 },
        show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] } },
      };

  return (
    <aside
      aria-hidden
      className="relative hidden overflow-hidden border-r border-line bg-canvas lg:flex lg:flex-col lg:justify-between lg:p-12"
    >
      <div className="hairline-grid absolute inset-0 opacity-70 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
      <Wordmark className="relative" />

      {/* The device screens stay dark on the light page, like a phone display. */}
      <div data-theme="dark" className="stage relative mx-auto h-[360px] w-[360px]">
        <div className="stage-stack absolute inset-0">
          <div className="stage-layer" style={{ transform: "translateZ(-80px)", opacity: 0.5 }} />
          <div className="stage-layer" style={{ transform: "translateZ(-40px)", opacity: 0.75 }} />

          <AnimatePresence mode="wait">
            <motion.div
              key={scene.key}
              className="stage-layer flex flex-col gap-3 p-6"
              variants={panel}
              initial="enter"
              animate="show"
              exit="leave"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted">{scene.eyebrow}</span>
                <span className="rounded-full bg-ink px-2 py-0.5 text-[10px] font-medium text-canvas">{scene.tag}</span>
              </div>
              <motion.div className="flex flex-col gap-3" variants={list}>
                {scene.rows.map((r) => (
                  <motion.div
                    key={r.label}
                    variants={line}
                    className="flex items-center justify-between rounded-xl border border-line bg-surface px-3 py-2.5 shadow-e1"
                  >
                    <div>
                      <p className="text-[12px] font-semibold text-ink">{r.label}</p>
                      <p className="text-[10px] text-muted">{r.meta}</p>
                    </div>
                    {r.tone ? (
                      <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold", toneClass[r.tone])}>{r.value}</span>
                    ) : (
                      <span className="num text-[15px] font-semibold text-ink">{r.value}</span>
                    )}
                  </motion.div>
                ))}
              </motion.div>
            </motion.div>
          </AnimatePresence>

          <AnimatePresence mode="wait">
            <motion.div
              key={`chip-${scene.key}`}
              className="stage-layer flex flex-col justify-center gap-1 px-5"
              style={{ inset: "auto", top: "-28px", right: "-56px", width: "190px", height: "92px" }}
              initial={reduce ? { opacity: 0, z: 90 } : { opacity: 0, z: 150, y: -20 }}
              animate={{ opacity: 1, z: 90, y: 0, transition: { duration: 0.6, delay: reduce ? 0 : 1.1, ease: [0.22, 1, 0.36, 1] } }}
              exit={{ opacity: 0, transition: { duration: 0.3 } }}
            >
              <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted">{scene.chip.label}</span>
              <span className="num text-[24px] font-semibold tracking-[-0.03em] text-ink">{scene.chip.value}</span>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <div className="relative max-w-md space-y-4">
        <AnimatePresence mode="wait">
          <motion.div
            key={`copy-${scene.key}`}
            className="space-y-2"
            initial={{ opacity: 0, y: reduce ? 0 : 10 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.5, delay: reduce ? 0 : 0.3 } }}
            exit={{ opacity: 0, y: reduce ? 0 : -6, transition: { duration: 0.3 } }}
          >
            <p className="text-[26px] font-semibold leading-tight tracking-[-0.03em] text-ink">{scene.title}</p>
            <p className="text-sm text-muted">{scene.body}</p>
          </motion.div>
        </AnimatePresence>
        <div className="flex gap-1.5">
          {SCENES.map((s, i) => (
            <span
              key={s.key}
              className={cn(
                "h-1 rounded-full transition-[width,background-color] duration-500",
                i === index ? "w-6 bg-ink" : "w-1.5 bg-line-strong",
              )}
            />
          ))}
        </div>
      </div>
    </aside>
  );
}
