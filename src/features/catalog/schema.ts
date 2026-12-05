import { z } from "zod";

export const COMPANY_ROLES = ["manufacturer", "supplier", "distributor", "importer", "marketer"] as const;
export type CompanyRole = (typeof COMPANY_ROLES)[number];
export const COMPANY_ROLE_LABELS: Record<CompanyRole, string> = {
  manufacturer: "Manufacturer",
  supplier: "Supplier",
  distributor: "Distributor",
  importer: "Importer",
  marketer: "Marketer",
};

export const PRODUCT_TYPES = ["medicine", "otc", "device", "cosmetic", "supplement", "baby_care", "other"] as const;
export const PRODUCT_TYPE_LABELS: Record<(typeof PRODUCT_TYPES)[number], string> = {
  medicine: "Medicine",
  otc: "OTC",
  device: "Medical device",
  cosmetic: "Cosmetic / skincare",
  supplement: "Supplement",
  baby_care: "Baby care",
  other: "Other",
};

export const RX_CLASSES = ["none", "rx", "controlled"] as const;
export const RX_LABELS: Record<(typeof RX_CLASSES)[number], string> = {
  none: "No prescription",
  rx: "Prescription required",
  controlled: "Controlled",
};

/** Turns a label like "Strip (10)" into a stable unit code: "strip". */
export function unitCode(label: string): string {
  const base = label
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/^(\d)/, "u$1")
    .slice(0, 24);
  return base || "unit";
}

export const unitSchema = z.object({
  code: z.string().regex(/^[a-z][a-z0-9_]{0,23}$/, "Use letters, digits or _"),
  label: z.string().trim().min(1, "Name the unit").max(40),
  multiplier: z.coerce.number().int("Whole numbers only").positive("Must be 1 or more"),
  sellable: z.boolean().default(true),
  sealed_required: z.boolean().default(false),
});
export type UnitInput = z.infer<typeof unitSchema>;

/** Same checks the database makes, so the form can say what is wrong before saving. */
export function checkUnits(units: UnitInput[]): string | null {
  if (units.length === 0) return "Add at least the base unit (for example Tablet = 1).";
  const bases = units.filter((u) => u.multiplier === 1);
  if (bases.length !== 1) return "Exactly one unit must have a quantity of 1. That is the base unit.";
  const codes = new Set(units.map((u) => u.code));
  if (codes.size !== units.length) return "Two units have the same name.";
  return null;
}

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

export const productSchema = z.object({
  sku: z
    .string()
    .trim()
    .regex(/^([A-Za-z0-9][A-Za-z0-9._/-]{0,39})?$/, "Use letters, digits and . _ / -")
    .optional()
    .transform((v) => (v ? v : undefined)),
  name: z.string().trim().min(2, "Enter at least 2 characters").max(160),
  generic_name: optionalText(160),
  strength: optionalText(60),
  dosage_form: optionalText(60),
  variant: optionalText(80),
  product_type: z.enum(PRODUCT_TYPES),
  rx_class: z.enum(RX_CLASSES),
  expiry_required: z.boolean(),
  category_id: z.uuid().optional().or(z.literal("").transform(() => undefined)),
  manufacturer_id: z.uuid().optional().or(z.literal("").transform(() => undefined)),
  is_active: z.boolean(),
  units: z.array(unitSchema).min(1),
  aliases: z.array(z.object({ alias: z.string().trim().min(1).max(120), language: z.enum(["en", "bn"]) })),
  barcodes: z.array(
    z.object({
      code: z.string().trim().regex(/^[A-Za-z0-9-]{4,64}$/, "4–64 letters, digits or -"),
      symbology: z.enum(["ean13", "ean8", "upca", "code128", "qr", "other"]),
      unit_code: z.string().optional(),
    }),
  ),
  prices: z.array(z.object({ unit_code: z.string(), amount: z.string().trim() })),
  /** Owner-defined product fields (Studio > Catalog). Validated again in SQL. */
  attributes: z.record(z.string().regex(/^[a-z][a-z0-9_]{1,39}$/), z.union([z.string().max(200), z.number(), z.boolean(), z.null()])).optional(),
});

export type AttributeField = { key: string; label: string; data_type: "text" | "number" | "boolean" | "select"; options: string[] };

/** Converts form strings to typed attribute values; empty means not set. Returns an error message for a bad number. */
export function toAttributeValues(fields: AttributeField[], raw: Record<string, string>): { values: Record<string, string | number | boolean | null>; error?: string } {
  const values: Record<string, string | number | boolean | null> = {};
  for (const f of fields) {
    const text = (raw[f.key] ?? "").trim();
    if (text === "") {
      values[f.key] = null;
    } else if (f.data_type === "number") {
      const n = Number(text);
      if (!Number.isFinite(n)) return { values, error: `${f.label} must be a number` };
      values[f.key] = n;
    } else if (f.data_type === "boolean") {
      values[f.key] = text === "true";
    } else {
      values[f.key] = text;
    }
  }
  return { values };
}
export type ProductInput = z.input<typeof productSchema>;

/** Parses a taka amount typed by a person: "12", "12.5", "1,200.00". Returns null when invalid. */
export function parseTaka(input: string): number | null {
  const clean = input.replace(/[,\s৳]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  return Number(clean);
}

export type SearchResult = {
  id: string;
  sku: string;
  name: string;
  generic_name: string | null;
  strength: string | null;
  dosage_form: string | null;
  variant: string | null;
  manufacturer: string | null;
  category: string | null;
  base_unit: string;
  rx_class: "none" | "rx" | "controlled";
  is_active: boolean;
  tier: number;
  score: number;
  strength_mismatch: boolean;
};
