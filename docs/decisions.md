# Decisions (ADR log)

| # | Date | Decision | Why | Alternatives |
|---|---|---|---|---|
| 1 | 2026-12-04 | Next.js 16 App Router + Supabase, modular monolith | V4 §02 stack; one deployable, transactional RPCs in Postgres | separate API service (rejected: more moving parts) |
| 2 | 2026-12-04 | Keep Next 16 defaults `cacheComponents` + `partialPrefetching`; wrap request-time data in `<Suspense>` | supported default of the installed version; static shell streams fast | disable (rejected: would diverge from framework direction) |
| 3 | 2026-12-04 | Multi-tenant from day one (`org_id` + composite FKs), one org/branch in use | V4 §07; avoids a painful later migration | single-tenant tables (rejected) |
| 4 | 2026-12-04 | Permissions = code-defined keys mirrored in SQL; roles per org with `rank` | granular, testable, prevents escalation | hard-coded role checks (rejected) |
| 5 | 2026-12-04 | Employees join via e-mail invitation matched on sign-up (DB trigger) | works without a server secret key in Phase 1 | Supabase admin invite e-mail (needs service key; Phase 2+) |
| 6 | 2026-12-04 | Any signed-in user without a membership may create their own organization | onboarding without manual DB work; tenant isolation makes it safe | invite-only (can be enforced by disabling sign-ups in Auth) |
| 7 | 2026-12-04 | Audit via generic row trigger + explicit `write_audit` in RPCs; append-only trigger | every config change captured even if a new path forgets | app-level logging only (rejected) |
| 8 | 2026-12-04 | SQL tests on plain Postgres 16 with a Supabase stub | Docker unavailable in the build environment; fast in CI | `supabase start` (planned additionally in Phase 9) |
| 9 | 2026-12-04 | Modules registry in code, settings rows in DB (Phase 2) | fixed set of supported behaviour; no arbitrary code/tables | free-form JSON flags (rejected) |
| 10 | 2026-12-04 | Routes from future phases are hidden from navigation | V4: no dead buttons; honesty over placeholders | "coming soon" links (rejected) |
| 11 | 2026-12-04 | Staging = Supabase project `pharmacy-inventory` in org "Musa Sir" (approved by owner), region ap-southeast-1 (Singapore) | nearest available region to Bangladesh on the list; free plan, $0 | ap-south-1 Mumbai (also close; can revisit before production) |
| 12 | 2026-12-04 | Earlier draft schema (pre-V4, single-tenant) replaced before any data existed | V4 arrived after the draft; draft did not meet tenancy/ledger rules | migrate draft forward (rejected: no data, cleaner to replace) |
| 13 | 2026-12-05 | Typed catalog RPCs (`save_company`, `save_supplier`, `save_category`, `save_product`, …) instead of one generic `save_catalog_entity` | each RPC checks its own permission and invariants; easier to test and audit | generic entity RPC (rejected: weak typing, broad permission) |
| 14 | 2026-12-05 | Settings: typed `setting_definitions` + `settings` rows at org / branch / role level; limits resolve to the strictest value, lists combine | owners can tighten but never loosen a limit below the business; unknown keys and bad values rejected in SQL | per-employee overrides (deferred: role level covers V4 examples) |
| 15 | 2026-12-05 | Module registry mirrored in SQL (`module_definitions`) and checked against the TS registry by a unit test; SMS/barcode/print/terminal need `module_readiness` from the Integration Hub (Phase 6) before they can turn on | the database, not the UI, refuses unsafe switches | UI-only guard (rejected) |
| 16 | 2026-12-05 | Product custom fields stored in `products.attributes` (jsonb) validated against `attribute_definitions`; values of hidden fields are kept on edit | no schema change per pharmacy; history not lost when an owner hides a field | EAV table `product_attributes` (rejected: more joins, same validation) |
