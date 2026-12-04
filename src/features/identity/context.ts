import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { can, type Permission } from "./permissions";
import { userContextSchema, type MembershipContext, type UserContext } from "./types";

/** Loads the signed-in user's profile, memberships and permissions (one RPC, request-scoped). */
export const getUserContext = cache(async (): Promise<UserContext | null> => {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return null;
  const { data, error } = await supabase.rpc("get_my_context");
  if (error) throw new Error(`Could not load your account: ${error.message}`);
  if (!data) return null;
  return userContextSchema.parse(data);
});

export type ActiveWorkspace = { user: UserContext; membership: MembershipContext };

/** Requires a signed-in user with an active membership; otherwise redirects. */
export async function requireWorkspace(): Promise<ActiveWorkspace> {
  const user = await getUserContext();
  if (!user) redirect("/login");
  const membership = user.memberships[0];
  if (!membership) redirect("/onboarding");
  return { user, membership };
}

/** Same as requireWorkspace, plus a permission check that renders the no-access page. */
export async function requirePermission(permission: Permission | Permission[]): Promise<ActiveWorkspace> {
  const ws = await requireWorkspace();
  if (!can(ws.membership.permissions, permission)) redirect("/no-access");
  return ws;
}
