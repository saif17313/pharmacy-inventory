# Progress log

## 2026-12-04 — Design skills + Playwright screenshot check (tooling, no app changes)

- Added seven vetted skills from emilkowalski/skills (MIT) under `.claude/skills/`; source commit, license and project overrides in `.claude/skills/README.md`.
- Added Playwright (`npm run test:e2e`) with a screenshot check of `/login` and `/signup` at 390 and 1440 px (heading visible, no sideways scroll). CI job `e2e` uploads the screenshots as an artifact.

| Suite | Command | Result |
|---|---|---|
| Lint + typecheck + unit (14 tests) | `npm run check` | pass |
| Build | `npm run build` | pass |
| E2E screenshots (4 tests) | `npm run test:e2e` | pass |
| SQL | `npm run test:db` | not run locally (no Postgres in this session); runs in CI, no SQL changed |

## 2026-12-04 — Phase 0 + Phase 1 (foundation)

**Current phase:** 1 (foundation) — code complete locally; staging apply pending owner confirmation.
**Next action:** apply migrations to staging, verify real sign-in for owner + cashier, then start Phase 2 (settings registry persistence, catalog, search).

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
| E2E sign-in against Supabase | — | not run (staging schema not applied yet) |

### Known gaps / risks
- Staging still holds the superseded draft tables; removal needs the owner's confirmation in the Supabase prompt.
- GitHub repository not created yet (cloud session cannot create repos); CI workflow is committed locally and runs once pushed.
- Supabase Auth redirect URLs/Site URL must include the deployed domain before e-mail links work there.
- Invitations do not send e-mail yet.
- Design references not yet visually reviewed (see design-system.md).

### Rollback
Phase 1 migrations are additive on an empty project. Forward fix = new migration; full reset of staging is acceptable while it holds only synthetic data.
