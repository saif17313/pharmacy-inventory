"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { Notice } from "@/components/ui/states";
import { saveCompany, saveSupplier } from "@/features/catalog/actions";
import { COMPANY_ROLES, COMPANY_ROLE_LABELS, type CompanyRole } from "@/features/catalog/schema";

type Company = { id: string; name: string; phone: string | null; email: string | null; address: string | null; is_active: boolean; version: number; roles: CompanyRole[] };

export function CompanyEditor({ company }: { company?: Company }) {
  const [state, action, pending] = useActionState(saveCompany, undefined);
  const fe = state?.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4" noValidate key={company ? `${company.id}-${company.version}` : state?.success}>
      {state?.error ? <Notice tone="danger" title={state.error} /> : null}
      {state?.success ? <Notice tone="success" title={state.success} /> : null}
      {company ? <input type="hidden" name="id" value={company.id} /> : null}
      {company ? <input type="hidden" name="version" value={company.version} /> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Company name" name="name" defaultValue={company?.name} required error={fe.name} />
        <TextField label="Phone" name="phone" optional defaultValue={company?.phone ?? ""} inputMode="tel" error={fe.phone} />
        <TextField label="E-mail" name="email" optional type="email" defaultValue={company?.email ?? ""} error={fe.email} />
        <TextField label="Address" name="address" optional defaultValue={company?.address ?? ""} error={fe.address} />
      </div>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Roles</legend>
        <div className="flex flex-wrap gap-2">
          {COMPANY_ROLES.map((r) => (
            <label key={r} className="flex h-9 cursor-pointer items-center gap-2 rounded-full border border-line-strong px-3 text-sm has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-canvas">
              <input type="checkbox" name="roles" value={r} defaultChecked={company ? company.roles.includes(r) : r === "manufacturer"} className="sr-only" />
              {COMPANY_ROLE_LABELS[r]}
            </label>
          ))}
        </div>
        {fe.roles ? <p role="alert" className="mt-1.5 text-sm text-danger">{fe.roles}</p> : null}
      </fieldset>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {company ? (
          <label className="flex items-center gap-2 text-sm">
            <input type="hidden" name="is_active" value="false" />
            <input type="checkbox" name="is_active" value="true" defaultChecked={company.is_active} className="size-4 accent-[var(--ink)]" />
            Active
          </label>
        ) : <span />}
        <Button type="submit" loading={pending}>{company ? "Save company" : "Add company"}</Button>
      </div>
    </form>
  );
}

type Supplier = { contact_name: string | null; phone: string | null; payment_terms: string | null; credit_days: number | null; lead_days: number | null; notes: string | null; status: "active" | "inactive"; version: number };

export function SupplierEditor({ companyId, supplier }: { companyId: string; supplier?: Supplier }) {
  const [state, action, pending] = useActionState(saveSupplier, undefined);
  const fe = state?.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4" noValidate key={supplier ? supplier.version : "new"}>
      {state?.error ? <Notice tone="danger" title={state.error} /> : null}
      {state?.success ? <Notice tone="success" title={state.success} /> : null}
      <input type="hidden" name="company_id" value={companyId} />
      {supplier ? <input type="hidden" name="version" value={supplier.version} /> : null}
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField label="Contact person" name="contact_name" optional defaultValue={supplier?.contact_name ?? ""} error={fe.contact_name} />
        <TextField label="Contact phone" name="phone" optional inputMode="tel" defaultValue={supplier?.phone ?? ""} error={fe.phone} />
        <TextField label="Payment terms" name="payment_terms" optional defaultValue={supplier?.payment_terms ?? ""} hint="For example Cash or Net 30" error={fe.payment_terms} />
        <TextField label="Credit days" name="credit_days" optional inputMode="numeric" defaultValue={supplier?.credit_days ?? ""} error={fe.credit_days} />
        <TextField label="Delivery days" name="lead_days" optional inputMode="numeric" defaultValue={supplier?.lead_days ?? ""} error={fe.lead_days} />
        <SelectField label="Status" name="status" defaultValue={supplier?.status ?? "active"}>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </SelectField>
      </div>
      <TextField label="Notes" name="notes" optional defaultValue={supplier?.notes ?? ""} error={fe.notes} />
      <div className="flex justify-end">
        <Button type="submit" variant="secondary" loading={pending}>Save supplier terms</Button>
      </div>
    </form>
  );
}
