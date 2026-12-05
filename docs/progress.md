# Progress log

## 2026-12-04 — Phase 0 + Phase 1 (foundation)

**Current phase:** 1 (foundation) — complete on staging; deployed to Vercel (synthetic data only).
**Next action:** owner sets Supabase Auth Site URL + redirect URLs to the Vercel domain, then verify real sign-in for owner + cashier, then start Phase 2 (settings registry persistence, catalog, search).

### Done
- Read Master Prompt, V4 spec (25 pp) and V3 blueprint (18 pp).
- Supabase staging project created: `pharmacy-inventory` (ref `jsiooecbyvwrokurlxbc`), org "Musa Sir", free plan ($0).
- Docs: requirements (coverage matrix), architecture, ERD, security (role matrix), integrations, design system, acceptance, decisions, this log, CLAUDE.md.
- Migrations: `20261204100000_foundation`, `…100100_identity_access`, `…100200_authz_rls`, `…100300_identity_rpcs`, `…100400_studio_business_team`.
- App: auth (sign in/up, reset, update password, PKCE + token-hash callbacks), onboarding (create pharmacy), workspace shell (sidebar, bottom nav, ⌘K palette, theme), Home (owner snapshot from real data / employee view), Control Studio: overview, Business & branch (edit + add branch), Team (invite, change role, disable/re-enable, revoke invitation), Roles & permissions (matrix editor), Modules (registry, read-only), Audit log (cursor pagination).

### Tests (actual results)
| Suite | Command | Result |
|---|---|---|
| SQL (clean rebuild + 39 assertions) | `npm run test:db` | pass |
| Unit (Vitest, 14 tests) | `npm test` | pass |
| Lint | `npm run lint` | pass |
| Typecheck | `npm run typecheck` | pass |
| Build | `npm run build` | pass |
| GitHub CI (first run on `main`) | Actions | pass — run 47266048608 |
| Staging smoke test (rolled back) | SQL via Supabase: create 2 users → create org → invite cashier → cashier signs up → isolation | pass: profiles auto-created, owner context, cashier auto-joined, other user sees 0 orgs/branches, nothing persisted |
| Vercel production build | `main` @ 07b68c1 → https://smart-pharmacy-os.vercel.app | pass: build READY; `/login` returns 200 with Supabase env present (no `/setup-required` redirect); unauthenticated `/studio` serves the sign-in page |
| Browser sign-in against staging | — | not run (needs Supabase Auth Site URL + redirect URLs set to the Vercel domain) |

### Known gaps / risks
- Staging: the superseded draft schema was moved to `draft_archive` (nothing deleted); its auth trigger could not be dropped by the migration role, so its function is a no-op. The owner can drop `draft_archive` from the dashboard.
- Migrations 4–5 were applied by the owner in the SQL Editor (the Supabase tool's confirmation prompt does not reach the owner's app), so they are not listed in `supabase_migrations.schema_migrations` on staging.
- Each role-permission insert writes its own audit row (~100 rows per new organization). Acceptable now; consider summarising in Phase 2.
- Supabase Auth redirect URLs/Site URL must include the deployed domain before e-mail links work there.
- Invitations do not send e-mail yet.
- Design references not yet visually reviewed (see design-system.md).

### Rollback
Phase 1 migrations are additive on an empty project. Forward fix = new migration; full reset of staging is acceptable while it holds only synthetic data.
