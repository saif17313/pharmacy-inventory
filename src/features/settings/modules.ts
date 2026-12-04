/**
 * Fixed, typed module registry (V4 §01 and §03). "Dynamic" means the owner configures
 * supported behaviour; it never means running arbitrary code or creating arbitrary tables.
 * Phase 2 persists the owner's choices in feature_settings; this file is the source of
 * truth for what exists, its defaults, and which safeguards can never be switched off.
 */

export type Delivery = "CORE" | "READY" | "LATER";

export type ModuleKey =
  | "core_sales"
  | "stock"
  | "audit"
  | "expiry_rx_safeguards"
  | "qr_receipt"
  | "discount_tracking"
  | "owner_alerts"
  | "cash_closing"
  | "lost_sales"
  | "customer_due"
  | "reservations"
  | "delivery_record"
  | "back_in_stock"
  | "prescription_attachments"
  | "visual_shelf_map"
  | "sms_receipt"
  | "barcode"
  | "thermal_print"
  | "payment_terminal"
  | "customer_display"
  | "ocr"
  | "ai_assistant"
  | "voice_search"
  | "iot_monitoring"
  | "multi_branch_transfers"
  | "offline_sync"
  | "ecommerce";

export type ModuleDefinition = {
  key: ModuleKey;
  name: string;
  description: string;
  delivery: Delivery;
  /** Business default for a new organization. */
  defaultEnabled: boolean;
  /** Mandatory safeguards are always on and have no toggle. */
  mandatory: boolean;
  /** Phase in which the module's workflow is implemented (V4 §11). */
  phase: number;
  dependsOn: ModuleKey[];
  /** Needs a provider, device or credential before it can go live. */
  needsSetup: boolean;
};

const m = (d: ModuleDefinition) => d;

export const MODULES: readonly ModuleDefinition[] = [
  m({ key: "core_sales", name: "Core sales", description: "POS checkout, invoices and sales history.", delivery: "CORE", defaultEnabled: true, mandatory: true, phase: 4, dependsOn: ["stock"], needsSetup: false }),
  m({ key: "stock", name: "Stock consistency", description: "Lots, balances and the append-only stock ledger.", delivery: "CORE", defaultEnabled: true, mandatory: true, phase: 3, dependsOn: [], needsSetup: false }),
  m({ key: "audit", name: "Audit log", description: "Who changed what and when. Cannot be disabled.", delivery: "CORE", defaultEnabled: true, mandatory: true, phase: 1, dependsOn: [], needsSetup: false }),
  m({ key: "expiry_rx_safeguards", name: "Expiry and prescription safeguards", description: "Blocks expired lots and enforces required prescription checks.", delivery: "CORE", defaultEnabled: true, mandatory: true, phase: 3, dependsOn: ["stock"], needsSetup: false }),
  m({ key: "qr_receipt", name: "QR receipt verification", description: "Customers verify receipt amount and report overcharge.", delivery: "CORE", defaultEnabled: true, mandatory: false, phase: 5, dependsOn: ["core_sales"], needsSetup: false }),
  m({ key: "discount_tracking", name: "Discount quotas", description: "Default and special discounts with daily employee quotas.", delivery: "CORE", defaultEnabled: true, mandatory: false, phase: 4, dependsOn: ["core_sales"], needsSetup: false }),
  m({ key: "owner_alerts", name: "Owner alerts and Action Center", description: "Low stock, expiry, discrepancies and tasks.", delivery: "CORE", defaultEnabled: true, mandatory: false, phase: 7, dependsOn: [], needsSetup: false }),
  m({ key: "cash_closing", name: "Cash shifts", description: "Open/close counter shifts and reconcile cash.", delivery: "CORE", defaultEnabled: true, mandatory: false, phase: 5, dependsOn: ["core_sales"], needsSetup: false }),
  m({ key: "lost_sales", name: "Lost sales", description: "Record demand for unavailable products.", delivery: "CORE", defaultEnabled: true, mandatory: false, phase: 7, dependsOn: [], needsSetup: false }),
  m({ key: "customer_due", name: "Customer due ledger", description: "Credit sales, collections and limits.", delivery: "CORE", defaultEnabled: false, mandatory: false, phase: 5, dependsOn: ["core_sales"], needsSetup: false }),
  m({ key: "reservations", name: "Reservations", description: "Hold stock for a customer with automatic release.", delivery: "CORE", defaultEnabled: false, mandatory: false, phase: 5, dependsOn: ["stock"], needsSetup: false }),
  m({ key: "delivery_record", name: "Delivery record", description: "Manual delivery status and payment reference.", delivery: "CORE", defaultEnabled: false, mandatory: false, phase: 5, dependsOn: ["core_sales"], needsSetup: false }),
  m({ key: "back_in_stock", name: "Back-in-stock requests", description: "Opt-in customer requests when stock returns.", delivery: "CORE", defaultEnabled: false, mandatory: false, phase: 7, dependsOn: ["stock"], needsSetup: false }),
  m({ key: "prescription_attachments", name: "Prescription attachments", description: "Private Rx images. Required checks stay on regardless.", delivery: "CORE", defaultEnabled: false, mandatory: false, phase: 5, dependsOn: ["expiry_rx_safeguards"], needsSetup: false }),
  m({ key: "visual_shelf_map", name: "Visual shelf map", description: "Optional map over real shelf locations.", delivery: "READY", defaultEnabled: false, mandatory: false, phase: 7, dependsOn: ["stock"], needsSetup: true }),
  m({ key: "sms_receipt", name: "SMS receipts", description: "Transactional receipt SMS via outbox. Not OTP.", delivery: "READY", defaultEnabled: false, mandatory: false, phase: 6, dependsOn: ["core_sales"], needsSetup: true }),
  m({ key: "barcode", name: "Barcode scanning", description: "Keyboard-wedge and camera scanning. Manual search always works.", delivery: "READY", defaultEnabled: false, mandatory: false, phase: 6, dependsOn: [], needsSetup: true }),
  m({ key: "thermal_print", name: "Thermal printing", description: "58/80 mm receipts via driver or bridge. Browser print always works.", delivery: "READY", defaultEnabled: false, mandatory: false, phase: 6, dependsOn: ["core_sales"], needsSetup: true }),
  m({ key: "payment_terminal", name: "Card terminal / gateway", description: "Verified payments by signed webhook. No card data stored.", delivery: "READY", defaultEnabled: false, mandatory: false, phase: 6, dependsOn: ["core_sales"], needsSetup: true }),
  m({ key: "customer_display", name: "Customer display", description: "Paired screen showing cart total and QR.", delivery: "READY", defaultEnabled: false, mandatory: false, phase: 6, dependsOn: ["core_sales"], needsSetup: true }),
  m({ key: "ocr", name: "Invoice OCR", description: "Draft extraction with mandatory human review.", delivery: "READY", defaultEnabled: false, mandatory: false, phase: 6, dependsOn: ["stock"], needsSetup: true }),
  m({ key: "ai_assistant", name: "Owner AI assistant", description: "Read-only questions over approved queries.", delivery: "READY", defaultEnabled: false, mandatory: false, phase: 6, dependsOn: [], needsSetup: true }),
  m({ key: "voice_search", name: "Bangla voice search", description: "Voice to typed search with confirmation.", delivery: "READY", defaultEnabled: false, mandatory: false, phase: 6, dependsOn: [], needsSetup: true }),
  m({ key: "iot_monitoring", name: "Temperature monitoring", description: "Sensor readings and range alerts.", delivery: "LATER", defaultEnabled: false, mandatory: false, phase: 10, dependsOn: ["stock"], needsSetup: true }),
  m({ key: "multi_branch_transfers", name: "Branch transfers", description: "In-transit stock between branches.", delivery: "LATER", defaultEnabled: false, mandatory: false, phase: 10, dependsOn: ["stock"], needsSetup: true }),
  m({ key: "offline_sync", name: "Offline operations", description: "Conflict-safe offline drafts.", delivery: "LATER", defaultEnabled: false, mandatory: false, phase: 10, dependsOn: [], needsSetup: true }),
  m({ key: "ecommerce", name: "Online orders", description: "Requires separate regulatory review.", delivery: "LATER", defaultEnabled: false, mandatory: false, phase: 10, dependsOn: ["core_sales"], needsSetup: true }),
];

export type ModuleLifecycle = "disabled" | "setup_required" | "test_mode" | "ready" | "enabled" | "degraded";

export function getModule(key: ModuleKey): ModuleDefinition {
  const found = MODULES.find((x) => x.key === key);
  if (!found) throw new Error(`Unknown module ${key}`);
  return found;
}

/** Effective on/off: mandatory modules ignore stored values; unknown keys are rejected upstream. */
export function isModuleEnabled(key: ModuleKey, stored: Partial<Record<ModuleKey, boolean>> = {}): boolean {
  const def = getModule(key);
  if (def.mandatory) return true;
  const desired = stored[key] ?? def.defaultEnabled;
  if (!desired) return false;
  return def.dependsOn.every((dep) => isModuleEnabled(dep, stored));
}

/** Validates a requested toggle. Returns an error message or null. */
export function validateToggle(
  key: ModuleKey,
  enable: boolean,
  stored: Partial<Record<ModuleKey, boolean>>,
  readiness: Partial<Record<ModuleKey, "ready" | "missing">> = {},
): string | null {
  const def = getModule(key);
  if (def.mandatory) return `${def.name} is a mandatory safeguard and cannot be turned off.`;
  if (def.delivery === "LATER") return `${def.name} is planned for a later phase and cannot be enabled yet.`;
  if (enable) {
    const missing = def.dependsOn.filter((dep) => !isModuleEnabled(dep, stored));
    if (missing.length) return `Turn on ${missing.map((k) => getModule(k).name).join(", ")} first.`;
    if (def.needsSetup && readiness[key] !== "ready") return `${def.name} needs setup and a successful test before it can be enabled.`;
  } else {
    const dependents = MODULES.filter((x) => x.dependsOn.includes(key) && isModuleEnabled(x.key, stored));
    if (dependents.length) return `Turn off ${dependents.map((d) => d.name).join(", ")} first.`;
  }
  return null;
}
