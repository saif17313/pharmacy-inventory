"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { Notice } from "@/components/ui/states";
import { saveProduct, type CatalogState } from "@/features/catalog/actions";
import {
  PRODUCT_TYPES,
  PRODUCT_TYPE_LABELS,
  RX_CLASSES,
  RX_LABELS,
  checkUnits,
  toAttributeValues,
  type AttributeField,
  unitCode,
  type ProductInput,
} from "@/features/catalog/schema";

type Option = { id: string; name: string };
type UnitRow = { code: string; label: string; multiplier: string; sellable: boolean; sealed_required: boolean; locked: boolean; price: string };

export type ProductFormValues = {
  id?: string;
  version?: number;
  sku: string;
  name: string;
  generic_name: string;
  strength: string;
  dosage_form: string;
  variant: string;
  product_type: (typeof PRODUCT_TYPES)[number];
  rx_class: (typeof RX_CLASSES)[number];
  expiry_required: boolean;
  category_id: string;
  manufacturer_id: string;
  is_active: boolean;
  units: UnitRow[];
  aliases: string;
  aliases_bn: string;
  barcodes: string;
  attributes: Record<string, string>;
};

export const EMPTY_PRODUCT: ProductFormValues = {
  sku: "",
  name: "",
  generic_name: "",
  strength: "",
  dosage_form: "Tablet",
  variant: "",
  product_type: "medicine",
  rx_class: "none",
  expiry_required: true,
  category_id: "",
  manufacturer_id: "",
  is_active: true,
  units: [
    { code: "tablet", label: "Tablet", multiplier: "1", sellable: true, sealed_required: false, locked: false, price: "" },
    { code: "strip", label: "Strip", multiplier: "10", sellable: true, sealed_required: false, locked: false, price: "" },
  ],
  aliases: "",
  aliases_bn: "",
  barcodes: "",
  attributes: {},
};

const FORMS = ["Tablet", "Capsule", "Syrup", "Suspension", "Injection", "Cream", "Ointment", "Drops", "Inhaler", "Powder", "Gel", "Lotion", "Other"];

export function ProductForm({
  initial,
  manufacturers,
  categories,
  fields = [],
}: {
  initial: ProductFormValues;
  manufacturers: Option[];
  categories: Option[];
  fields?: AttributeField[];
}) {
  const router = useRouter();
  const [v, setV] = useState<ProductFormValues>(initial);
  const [state, setState] = useState<CatalogState>(undefined);
  const [pending, startTransition] = useTransition();
  const fe = state?.fieldErrors ?? {};

  const set = <K extends keyof ProductFormValues>(k: K, value: ProductFormValues[K]) => setV((s) => ({ ...s, [k]: value }));
  const setUnit = (i: number, patch: Partial<UnitRow>) =>
    setV((s) => ({ ...s, units: s.units.map((u, j) => (j === i ? { ...u, ...patch } : u)) }));

  const setAttr = (key: string, value: string) => setV((s) => ({ ...s, attributes: { ...s.attributes, [key]: value } }));

  const toInput = (): ProductInput => {
    const lines = (text: string) => text.split(/[\n,]/).map((x) => x.trim()).filter(Boolean);
    return {
      sku: v.sku,
      name: v.name,
      generic_name: v.generic_name,
      strength: v.strength,
      dosage_form: v.dosage_form,
      variant: v.variant,
      product_type: v.product_type,
      rx_class: v.rx_class,
      expiry_required: v.expiry_required,
      category_id: v.category_id,
      manufacturer_id: v.manufacturer_id,
      is_active: v.is_active,
      units: v.units.map((u) => ({
        code: u.code,
        label: u.label,
        multiplier: Number(u.multiplier),
        sellable: u.sellable,
        sealed_required: u.sealed_required,
      })),
      aliases: [
        ...lines(v.aliases).map((alias) => ({ alias, language: "en" as const })),
        ...lines(v.aliases_bn).map((alias) => ({ alias, language: "bn" as const })),
      ],
      barcodes: lines(v.barcodes).map((code) => ({ code, symbology: "other" as const })),
      prices: v.units.filter((u) => u.sellable).map((u) => ({ unit_code: u.code, amount: u.price })),
      attributes: toAttributeValues(fields, v.attributes).values,
    };
  };

  const submit = (allowDuplicate = false) => {
    const units = v.units.map((u) => ({ code: u.code, label: u.label, multiplier: Number(u.multiplier), sellable: u.sellable, sealed_required: u.sealed_required }));
    const problem = checkUnits(units);
    if (problem) {
      setState({ error: problem, fieldErrors: { units: problem } });
      return;
    }
    const attrError = toAttributeValues(fields, v.attributes).error;
    if (attrError) {
      setState({ error: attrError });
      return;
    }
    startTransition(async () => {
      const res = await saveProduct({ id: v.id, version: v.version, allowDuplicate, product: toInput() });
      setState(res);
      if (res?.id && !res.error) {
        if (!v.id) router.push(`/catalog/${res.id}?saved=1`);
        else router.refresh();
      }
    });
  };

  const base = v.units.find((u) => u.multiplier === "1");

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit(false);
      }}
      className="space-y-6"
    >
      {state?.duplicates?.length ? (
        <Notice tone="warning" title="This looks like a product you already have">
          <ul className="mt-2 space-y-1">
            {state.duplicates.map((d) => (
              <li key={d.id}>
                <Link href={`/catalog/${d.id}`} className="font-medium underline underline-offset-4">
                  {d.name} {d.strength} {d.dosage_form}
                </Link>{" "}
                <span className="text-muted">· {d.manufacturer ?? "No company"} · {d.sku}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2">Use the existing product. Only save a new one if it is a different variant, such as another pack.</p>
          <div className="mt-3">
            <Button type="button" variant="secondary" size="sm" loading={pending} onClick={() => submit(true)}>
              Save as a different variant
            </Button>
          </div>
        </Notice>
      ) : state?.error ? (
        <Notice tone="danger" title={state.error} />
      ) : state?.success ? (
        <Notice tone="success" title={state.success} />
      ) : null}

      <section className="surface space-y-4 p-5 sm:p-6" aria-labelledby="identity-h">
        <h2 id="identity-h" className="text-[15px] font-semibold">Identity</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Brand / product name" value={v.name} onChange={(e) => set("name", e.target.value)} required error={fe.name} />
          <TextField label="Generic name" optional value={v.generic_name} onChange={(e) => set("generic_name", e.target.value)} hint="For example Paracetamol" error={fe.generic_name} />
          <TextField label="Strength" optional value={v.strength} onChange={(e) => set("strength", e.target.value)} hint="For example 500 mg or 120 mg/5 ml" error={fe.strength} />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="form" className="text-sm font-medium text-ink">Dosage form</label>
            <input
              id="form"
              list="forms"
              value={v.dosage_form}
              onChange={(e) => set("dosage_form", e.target.value)}
              className="h-11 w-full rounded-[var(--radius-control)] border border-line-strong bg-surface px-3.5 text-[15px] focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
            />
            <datalist id="forms">{FORMS.map((f) => <option key={f} value={f} />)}</datalist>
          </div>
          <SelectField label="Company (manufacturer)" value={v.manufacturer_id} onChange={(e) => set("manufacturer_id", e.target.value)} error={fe.manufacturer_id}
            hint={<>Missing? <Link href="/catalog/companies" className="underline underline-offset-4">Add the company</Link> first.</>}>
            <option value="">Not set</option>
            {manufacturers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </SelectField>
          <SelectField label="Category" value={v.category_id} onChange={(e) => set("category_id", e.target.value)} error={fe.category_id}>
            <option value="">Not set</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </SelectField>
          <TextField label="Variant" optional value={v.variant} onChange={(e) => set("variant", e.target.value)} hint="Pack or flavour, only if it differs from another product" error={fe.variant} />
          <TextField label="SKU" optional value={v.sku} onChange={(e) => set("sku", e.target.value)} hint={v.id ? undefined : "Leave empty and one is created for you"} error={fe.sku} />
          <SelectField label="Type" value={v.product_type} onChange={(e) => set("product_type", e.target.value as ProductFormValues["product_type"])}>
            {PRODUCT_TYPES.map((t) => <option key={t} value={t}>{PRODUCT_TYPE_LABELS[t]}</option>)}
          </SelectField>
          <SelectField label="Prescription" value={v.rx_class} onChange={(e) => set("rx_class", e.target.value as ProductFormValues["rx_class"])}>
            {RX_CLASSES.map((t) => <option key={t} value={t}>{RX_LABELS[t]}</option>)}
          </SelectField>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" className="size-4 accent-[var(--ink)]" checked={v.expiry_required} onChange={(e) => set("expiry_required", e.target.checked)} />
            Expiry date required when receiving stock
          </label>
          {v.id ? (
            <label className="flex items-center gap-2">
              <input type="checkbox" className="size-4 accent-[var(--ink)]" checked={!v.is_active} onChange={(e) => set("is_active", !e.target.checked)} />
              Archived (hidden from selling and receiving)
            </label>
          ) : null}
        </div>
      </section>

      {fields.length > 0 ? (
        <section className="surface space-y-4 p-5 sm:p-6" aria-labelledby="fields-h">
          <div>
            <h2 id="fields-h" className="text-[15px] font-semibold">More details</h2>
            <p className="text-sm text-muted">Fields your pharmacy added in Studio. All optional.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {fields.map((f) =>
              f.data_type === "select" || f.data_type === "boolean" ? (
                <SelectField key={f.key} label={f.label} value={v.attributes[f.key] ?? ""} onChange={(e) => setAttr(f.key, e.target.value)}>
                  <option value="">Not set</option>
                  {f.data_type === "boolean" ? (
                    <>
                      <option value="true">Yes</option>
                      <option value="false">No</option>
                    </>
                  ) : (
                    f.options.map((o) => <option key={o} value={o}>{o}</option>)
                  )}
                </SelectField>
              ) : (
                <TextField key={f.key} label={f.label} optional value={v.attributes[f.key] ?? ""}
                  inputMode={f.data_type === "number" ? "decimal" : undefined} onChange={(e) => setAttr(f.key, e.target.value)} />
              ),
            )}
          </div>
        </section>
      ) : null}

      <section className="surface space-y-4 p-5 sm:p-6" aria-labelledby="units-h">
        <div>
          <h2 id="units-h" className="text-[15px] font-semibold">Units and selling prices</h2>
          <p className="text-sm text-muted">
            The base unit has quantity 1. Other units say how many base units they contain, for example Strip = 10 tablets.
            Quantities can&apos;t change later, because stock is counted in base units.
          </p>
        </div>
        {fe.units ? <p role="alert" className="text-sm text-danger">{fe.units}</p> : null}
        <div className="space-y-2">
          <div className="hidden grid-cols-[1.2fr_0.9fr_0.9fr_auto_auto_auto] gap-3 px-1 text-xs font-medium text-muted sm:grid">
            <span>Unit</span><span>Quantity ({base?.label || "base"})</span><span>Price (৳)</span><span>Sellable</span><span>Sealed only</span><span />
          </div>
          {v.units.map((u, i) => (
            <div key={i} className="grid grid-cols-2 gap-3 rounded-[var(--radius-control)] border border-line p-3 sm:grid-cols-[1.2fr_0.9fr_0.9fr_auto_auto_auto] sm:items-center sm:border-0 sm:p-1">
              <input aria-label="Unit name" value={u.label} placeholder="Strip"
                onChange={(e) => setUnit(i, u.locked ? { label: e.target.value } : { label: e.target.value, code: unitCode(e.target.value) })}
                className="col-span-2 h-10 rounded-[10px] border border-line-strong bg-surface px-3 text-sm sm:col-span-1" />
              <input aria-label={`Quantity of ${u.label || "unit"}`} inputMode="numeric" value={u.multiplier} disabled={u.locked}
                onChange={(e) => setUnit(i, { multiplier: e.target.value.replace(/\D/g, "") })}
                className="h-10 rounded-[10px] border border-line-strong bg-surface px-3 text-sm disabled:bg-sunken disabled:text-muted" />
              <input aria-label={`Price per ${u.label || "unit"}`} inputMode="decimal" value={u.price} disabled={!u.sellable} placeholder={u.sellable ? "0.00" : "Not sold"}
                aria-invalid={fe[`price.${u.code}`] ? true : undefined}
                onChange={(e) => setUnit(i, { price: e.target.value })}
                className="num h-10 rounded-[10px] border border-line-strong bg-surface px-3 text-sm disabled:bg-sunken aria-[invalid=true]:border-danger" />
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[var(--ink)]" checked={u.sellable} onChange={(e) => setUnit(i, { sellable: e.target.checked })} /><span className="sm:sr-only">Sellable</span></label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[var(--ink)]" checked={u.sealed_required} onChange={(e) => setUnit(i, { sealed_required: e.target.checked })} /><span className="sm:sr-only">Sealed only</span></label>
              <button type="button" disabled={u.locked} title={u.locked ? "Saved units can't be removed. Untick Sellable instead." : `Remove ${u.label}`}
                aria-label={`Remove ${u.label || "unit"}`}
                onClick={() => setV((s) => ({ ...s, units: s.units.filter((_, j) => j !== i) }))}
                className="grid size-10 place-items-center rounded-[10px] text-muted hover:bg-sunken hover:text-danger disabled:opacity-30">
                <Trash2 className="size-4" aria-hidden />
              </button>
            </div>
          ))}
        </div>
        <Button type="button" variant="secondary" size="sm"
          onClick={() => setV((s) => ({ ...s, units: [...s.units, { code: "", label: "", multiplier: "", sellable: true, sealed_required: false, locked: false, price: "" }] }))}>
          <Plus className="size-4" aria-hidden /> Add unit
        </Button>
      </section>

      <section className="surface space-y-4 p-5 sm:p-6" aria-labelledby="search-h">
        <div>
          <h2 id="search-h" className="text-[15px] font-semibold">Other names and barcodes</h2>
          <p className="text-sm text-muted">Separate with commas or new lines. Search uses all of these.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Area label="Other spellings" value={v.aliases} onChange={(x) => set("aliases", x)} placeholder="Napa tab, Napa 500" />
          <Area label="Bangla names" value={v.aliases_bn} onChange={(x) => set("aliases_bn", x)} placeholder="নাপা" lang="bn" />
          <Area label="Barcodes" value={v.barcodes} onChange={(x) => set("barcodes", x)} placeholder="8941100500012" />
        </div>
      </section>

      <div className="sticky bottom-0 -mx-4 flex justify-end gap-2 border-t border-line bg-canvas/90 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
        <Link href="/catalog" className="inline-flex h-11 items-center rounded-[var(--radius-control)] px-4 text-sm font-medium text-ink hover:bg-sunken">Cancel</Link>
        <Button type="submit" loading={pending}>{v.id ? "Save product" : "Add product"}</Button>
      </div>
    </form>
  );
}

function Area({ label, value, onChange, placeholder, lang }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; lang?: string }) {
  const id = `area-${label.replace(/\s+/g, "-").toLowerCase()}`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-ink">{label}</label>
      <textarea id={id} lang={lang} rows={3} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)}
        className="rounded-[var(--radius-control)] border border-line-strong bg-surface px-3.5 py-2.5 text-[15px] placeholder:text-muted/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25" />
    </div>
  );
}
