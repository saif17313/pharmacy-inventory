"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { Notice } from "@/components/ui/states";
import { inviteMember, updateMembership } from "@/features/studio/actions";

type Role = { key: string; name: string };

export function InviteForm({ roles }: { roles: Role[] }) {
  const [state, action, pending] = useActionState(inviteMember, undefined);
  return (
    <form action={action} className="space-y-4" noValidate>
      {state?.error ? <Notice tone="danger" title={state.error} /> : null}
      {state?.success ? <Notice tone="success" title="Invitation created">{state.success}</Notice> : null}
      <div className="grid gap-4 sm:grid-cols-[1fr_200px_auto] sm:items-end">
        <TextField label="E-mail" name="email" type="email" inputMode="email" autoComplete="off" required error={state?.fieldErrors?.email} />
        <SelectField label="Role" name="role_key" defaultValue={roles.find((r) => r.key === "cashier")?.key ?? roles[0]?.key} error={state?.fieldErrors?.role_key}>
          {roles.map((r) => (
            <option key={r.key} value={r.key}>
              {r.name}
            </option>
          ))}
        </SelectField>
        <Button type="submit" loading={pending}>Invite</Button>
      </div>
    </form>
  );
}

type Member = { membership_id: string; role_key: string; status: "active" | "disabled"; version: number; display_name: string | null; email: string | null };

export function MemberControls({ member, roles }: { member: Member; roles: Role[] }) {
  const [state, action, pending] = useActionState(updateMembership, undefined);
  const [confirming, setConfirming] = useState(false);
  const name = member.display_name ?? member.email ?? "this member";
  return (
    <div className="flex flex-col items-stretch gap-2 sm:items-end">
      <div className="flex flex-wrap items-center gap-2">
        <form action={action} className="flex items-center gap-2">
          <input type="hidden" name="membership_id" value={member.membership_id} />
          <input type="hidden" name="version" value={member.version} />
          <label className="sr-only" htmlFor={`role-${member.membership_id}`}>Role for {name}</label>
          <select
            id={`role-${member.membership_id}`}
            name="role_key"
            defaultValue={member.role_key}
            disabled={pending}
            onChange={(e) => e.currentTarget.form?.requestSubmit()}
            className="h-9 rounded-[10px] border border-line bg-surface px-2.5 text-sm"
          >
            {roles.map((r) => (
              <option key={r.key} value={r.key}>{r.name}</option>
            ))}
          </select>
        </form>
        {member.status === "active" ? (
          confirming ? (
            <form action={action} className="flex items-center gap-1.5">
              <input type="hidden" name="membership_id" value={member.membership_id} />
              <input type="hidden" name="version" value={member.version} />
              <input type="hidden" name="status" value="disabled" />
              <Button type="submit" size="sm" variant="danger" loading={pending}>Disable {name}</Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>Cancel</Button>
            </form>
          ) : (
            <Button size="sm" variant="secondary" onClick={() => setConfirming(true)}>Disable</Button>
          )
        ) : (
          <form action={action}>
            <input type="hidden" name="membership_id" value={member.membership_id} />
            <input type="hidden" name="version" value={member.version} />
            <input type="hidden" name="status" value="active" />
            <Button type="submit" size="sm" variant="secondary" loading={pending}>Re-enable</Button>
          </form>
        )}
      </div>
      {state?.error ? <p role="alert" className="text-sm text-danger">{state.error}</p> : null}
    </div>
  );
}
