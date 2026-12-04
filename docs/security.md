# Security

## Role matrix (system templates, editable except Owner)

| Capability | Owner | Manager | Pharmacist | Cashier |
|---|---|---|---|---|
| Studio: business, branches, counters | ✅ | view | — | — |
| Studio: invite/disable staff, change roles | ✅ | ✅ (not above own rank) | — | — |
| Edit role permission templates | ✅ | — | — | — |
| Modules, integrations, devices | ✅ | — | — | — |
| Sales/inventory/finance policies | ✅ | ✅ | — | — |
| Audit log | ✅ | ✅ | — | — |
| Catalog edit | ✅ | ✅ | ✅ | view |
| Receive purchases, count stock | ✅ | ✅ | ✅ | — |
| Approve adjustments/disposal | ✅ | ✅ | request | — |
| Sell, hold cart, own special-discount quota | ✅ | ✅ | ✅ | ✅ |
| Approve discount override | ✅ | ✅ | — | — |
| Returns/refunds/voids | approve | approve | request | request |
| Profit and cost data | ✅ | ✅ | — | — |
| Prescription view / verify | ✅ | ✅ | ✅ | — |

Permission keys are listed in `src/features/identity/permissions.ts` and seeded in SQL; a unit test keeps them identical.

## Controls in place (Phase 1)

- Supabase Auth owns credentials; no password columns. Login errors do not reveal whether an e-mail exists; password reset always answers the same.
- Server uses `auth.getClaims()` (JWT verified), never `getSession()`, for identity.
- RLS on every table; `anon` has no table or RPC access; future tables default to no `anon` grant.
- `SECURITY DEFINER` functions use `set search_path = ''`, schema-qualified names, explicit permission checks, and `revoke execute … from public, anon`.
- No privilege escalation: role rank checks in `invite_member` / `update_membership`; owner role immutable; at least one active owner enforced; users cannot change their own role/status.
- Profiles: column-level grants (`display_name`, `phone`, `locale` only).
- Composite FKs make cross-tenant references impossible.
- Audit log append-only (trigger), redacts secret-like keys, readable only with `audit.view`.
- Post-login redirect restricted to same-origin paths (`safeNextPath`).
- `.env*` ignored by git; `.env.example` has placeholders only; only the publishable key is public.

## Planned

| Item | Phase |
|---|---|
| MFA for privileged users; session revoke workflow | 2 |
| Private storage buckets with object policies, signed URLs, size/type/checksum | 3/5 |
| Rate limiting for receipt verification and complaint endpoints | 5 |
| Secret storage in Supabase Vault behind server-only path; write-only UI | 6 |
| Webhook signature, replay and amount checks | 6 |
| CSP (nonce/hash for the inline theme script), security headers | 9 |
| Dependency audit in CI, backup + restore drill | 9 |

## Supabase advisor (2026-12-04)

Security advisor reports 8 WARN `authenticated_security_definer_function_executable` for the public RPCs (`create_organization`, `get_my_context`, `invite_member`, `list_team`, `revoke_invitation`, `set_role_permissions`, `update_membership`, `update_organization`). This is intentional: they are the audited command surface, each checks the caller's permission inside, and none is executable by `anon`. Reviewed, accepted.

## Known gaps

- E-mail invitations are not sent by the app; the owner tells the employee to sign up with the invited address.
- Public sign-up is open: anyone can create an account, but without an invitation they can only create their own isolated organization. Disable open sign-up in Supabase Auth settings before production if the business prefers invite-only.
