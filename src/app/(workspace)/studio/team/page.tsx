import type { Metadata } from "next";
import { Suspense } from "react";
import { MailPlus, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PageHeader } from "@/components/ui/states";
import { requirePermission } from "@/features/identity/context";
import { can } from "@/features/identity/permissions";
import { revokeInvitation } from "@/features/studio/actions";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime, initials } from "@/lib/format";
import { InviteForm, MemberControls } from "./forms";

export const metadata: Metadata = { title: "Team & access" };

type Member = {
  membership_id: string;
  user_id: string;
  display_name: string | null;
  email: string | null;
  role_key: string;
  role_name: string;
  role_rank: number;
  status: "active" | "disabled";
  version: number;
};
type Invitation = { id: string; email: string; role_name: string; expires_at: string };
type Role = { key: string; name: string; rank: number };

export default function TeamPage() {
  return (
    <>
      <PageHeader eyebrow="Studio" title="Team & access" description="Each employee has their own login. Disabling someone removes access immediately; their history stays." />
      <Suspense fallback={<div className="skeleton h-80" />}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  const { user, membership } = await requirePermission("studio.team.view");
  const manage = can(membership.permissions, "studio.team.manage");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_team", { p_org: membership.org_id });
  if (error) throw new Error(error.message);
  const members = (data?.members ?? []) as Member[];
  const invitations = (data?.invitations ?? []) as Invitation[];
  const roles = (data?.roles ?? []) as Role[];
  const myRank = roles.find((r) => r.key === membership.role_key)?.rank ?? 1000;
  const grantable = roles.filter((r) => r.rank >= myRank);

  return (
    <div className="space-y-6">
      {manage ? (
        <section className="surface p-5 sm:p-6" aria-labelledby="invite-h">
          <h2 id="invite-h" className="mb-1 text-[15px] font-semibold">Invite an employee</h2>
          <p className="mb-4 text-sm text-muted">
            They create an account with this e-mail and join automatically. No e-mail is sent by the app yet; tell them the address of this site.
          </p>
          <InviteForm roles={grantable} />
        </section>
      ) : null}

      <section className="surface overflow-hidden" aria-labelledby="members-h">
        <div className="flex items-center justify-between px-5 pt-5 sm:px-6">
          <h2 id="members-h" className="text-[15px] font-semibold">Members</h2>
          <Badge>{members.length}</Badge>
        </div>
        {members.length === 0 ? (
          <EmptyState icon={<Users className="size-5" aria-hidden />} title="No members yet" />
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {members.map((m) => {
              const isSelf = m.user_id === user.user_id;
              const canEdit = manage && !isSelf && m.role_rank >= myRank;
              return (
                <li key={m.membership_id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-sunken text-xs font-semibold text-ink-2">
                      {initials(m.display_name ?? m.email)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ink">
                        {m.display_name ?? m.email} {isSelf ? <span className="text-sm font-normal text-muted">(you)</span> : null}
                      </p>
                      <p className="truncate text-sm text-muted">{m.email}</p>
                    </div>
                  </div>
                  {canEdit ? (
                    <MemberControls member={m} roles={grantable} />
                  ) : (
                    <div className="flex gap-2">
                      <Badge>{m.role_name}</Badge>
                      {m.status === "disabled" ? <Badge tone="danger">Disabled</Badge> : null}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="surface p-5 sm:p-6" aria-labelledby="inv-h">
        <h2 id="inv-h" className="mb-3 text-[15px] font-semibold">Pending invitations</h2>
        {invitations.length === 0 ? (
          <EmptyState icon={<MailPlus className="size-5" aria-hidden />} title="No pending invitations" className="py-6" />
        ) : (
          <ul className="divide-y divide-line">
            {invitations.map((i) => (
              <li key={i.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-medium text-ink">{i.email}</p>
                  <p className="text-xs text-muted">
                    {i.role_name} · expires {formatDateTime(i.expires_at)}
                  </p>
                </div>
                {manage ? (
                  <form action={revokeInvitation}>
                    <input type="hidden" name="id" value={i.id} />
                    <button type="submit" className="h-9 rounded-[10px] px-3 text-sm font-medium text-danger hover:bg-danger-soft">
                      Revoke invitation
                    </button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
