"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireWorkspace } from "@/features/identity/context";
import { PERMISSIONS } from "@/features/identity/permissions";

export type ActionState = { error?: string; fieldErrors?: Record<string, string>; success?: string } | undefined;

function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[String(issue.path[0] ?? "form")] ??= issue.message;
  return out;
}

/** Database errors raised by our RPCs are written for people; anything else gets a generic message. */
function dbMessage(error: { code?: string; message: string } | null): string {
  if (!error) return "Something went wrong.";
  if (["42501", "22023", "23505", "23514", "40001", "28000"].includes(error.code ?? "")) return error.message;
  if (error.code === "P0001") return error.message;
  return "The change could not be saved. Nothing was changed. Try again.";
}

const code = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9][A-Z0-9_-]{0,15}$/, "Use 1–16 letters, digits, - or _");

const createOrgSchema = z.object({
  name: z.string().trim().min(2, "Enter at least 2 characters").max(120),
  branch_name: z.string().trim().min(2, "Enter at least 2 characters").max(120),
  branch_code: code,
});

export async function createOrganization(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = createOrgSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const supabase = await createClient();
  const { error } = await supabase.rpc("create_organization", {
    p_name: parsed.data.name,
    p_branch_name: parsed.data.branch_name,
    p_branch_code: parsed.data.branch_code,
  });
  if (error) return { error: dbMessage(error) };
  redirect("/home");
}

const orgSchema = z.object({
  name: z.string().trim().min(2, "Enter at least 2 characters").max(120),
  legal_name: z.string().trim().max(160).optional(),
  version: z.coerce.number().int().positive(),
});

export async function updateOrganization(_: ActionState, formData: FormData): Promise<ActionState> {
  const { membership } = await requireWorkspace();
  const parsed = orgSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_organization", {
    p_org: membership.org_id,
    p_name: parsed.data.name,
    p_legal_name: parsed.data.legal_name ?? "",
    p_expected_version: parsed.data.version,
  });
  if (error) return { error: dbMessage(error) };
  revalidatePath("/", "layout");
  return { success: "Business details saved." };
}

const branchSchema = z.object({
  name: z.string().trim().min(2, "Enter at least 2 characters").max(120),
  code,
  address: z.string().trim().max(240).optional(),
  phone: z.string().trim().max(32).optional(),
});

export async function addBranch(_: ActionState, formData: FormData): Promise<ActionState> {
  const { membership } = await requireWorkspace();
  const parsed = branchSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const supabase = await createClient();
  const { error } = await supabase.from("branches").insert({
    org_id: membership.org_id,
    name: parsed.data.name,
    code: parsed.data.code,
    address: parsed.data.address || null,
    phone: parsed.data.phone || null,
  });
  if (error) {
    if (error.code === "23505") return { fieldErrors: { code: "This code is already used by another branch" } };
    if (error.code === "42501") return { error: "You do not have permission to add branches." };
    return { error: dbMessage(error) };
  }
  revalidatePath("/studio/general");
  return { success: `Branch ${parsed.data.name} added.` };
}

const inviteSchema = z.object({
  email: z.email("Enter a valid e-mail address").transform((v) => v.trim().toLowerCase()),
  role_key: z.string().min(1, "Choose a role"),
});

export async function inviteMember(_: ActionState, formData: FormData): Promise<ActionState> {
  const { membership } = await requireWorkspace();
  const parsed = inviteSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const supabase = await createClient();
  const { error } = await supabase.rpc("invite_member", {
    p_org: membership.org_id,
    p_email: parsed.data.email,
    p_role_key: parsed.data.role_key,
    p_branch_ids: [],
  });
  if (error) return { error: dbMessage(error) };
  revalidatePath("/studio/team");
  return {
    success: `${parsed.data.email} is invited. They join automatically when they create an account with this address.`,
  };
}

export async function revokeInvitation(formData: FormData): Promise<void> {
  await requireWorkspace();
  const id = z.uuid().parse(formData.get("id"));
  const supabase = await createClient();
  const { error } = await supabase.rpc("revoke_invitation", { p_invitation: id });
  if (error) throw new Error(dbMessage(error));
  revalidatePath("/studio/team");
}

const membershipSchema = z.object({
  membership_id: z.uuid(),
  role_key: z.string().optional(),
  status: z.enum(["active", "disabled"]).optional(),
  version: z.coerce.number().int().positive(),
});

export async function updateMembership(_: ActionState, formData: FormData): Promise<ActionState> {
  await requireWorkspace();
  const parsed = membershipSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid request." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_membership", {
    p_membership: parsed.data.membership_id,
    p_role_key: parsed.data.role_key || null,
    p_status: parsed.data.status || null,
    p_expected_version: parsed.data.version,
  });
  if (error) return { error: dbMessage(error) };
  revalidatePath("/studio/team");
  return { success: "Saved." };
}

export async function setRolePermissions(_: ActionState, formData: FormData): Promise<ActionState> {
  await requireWorkspace();
  const roleId = z.uuid().safeParse(formData.get("role_id"));
  const version = z.coerce.number().int().positive().safeParse(formData.get("version"));
  if (!roleId.success || !version.success) return { error: "Invalid request." };
  const keys = formData.getAll("permissions").map(String);
  const allowed = new Set<string>(PERMISSIONS);
  if (keys.some((k) => !allowed.has(k))) return { error: "Unknown permission." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_role_permissions", {
    p_role: roleId.data,
    p_permissions: keys,
    p_expected_version: version.data,
  });
  if (error) return { error: dbMessage(error) };
  revalidatePath("/studio/permissions");
  return { success: "Permissions saved." };
}
