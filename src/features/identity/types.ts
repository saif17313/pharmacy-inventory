import { z } from "zod";

export const branchSchema = z.object({ id: z.uuid(), code: z.string(), name: z.string() });

export const membershipContextSchema = z.object({
  membership_id: z.uuid(),
  org_id: z.uuid(),
  org_name: z.string(),
  is_demo: z.boolean(),
  timezone: z.string(),
  currency: z.string(),
  role_key: z.string(),
  role_name: z.string(),
  permissions: z.array(z.string()),
  branches: z.array(branchSchema),
});

export const userContextSchema = z.object({
  user_id: z.uuid(),
  display_name: z.string().nullable(),
  email: z.string().nullable(),
  locale: z.enum(["en", "bn"]),
  memberships: z.array(membershipContextSchema),
});

export type UserContext = z.infer<typeof userContextSchema>;
export type MembershipContext = z.infer<typeof membershipContextSchema>;
