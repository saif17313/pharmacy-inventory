# Architecture

## Shape

Modular monolith (V4 §02). Browser → Next.js server (Server Components, Server Actions, route handlers) → Supabase PostgreSQL through **authorized transactional RPCs** → audit/outbox. Background workers (Phase 6) → provider adapters → delivery/verification records. No microservices, no external search or AI dependency for basic work.

The client never sets final prices, roles, stock, discount quotas, payment verification or invoice totals. Server Components render read-only pages; interactive forms are client components that call server actions, which validate with Zod and then call RPCs that re-check permission in the database.

```
src/app/(auth)/            login, signup, reset-password, update-password
src/app/(workspace)/       home, studio/* (later: pos, catalog, inventory, purchases, sales, customers, suppliers, finance, reports, alerts)
src/app/auth/              PKCE callback and token-hash confirm route handlers
src/app/onboarding/        create the first organization
src/features/<domain>/     identity, settings, studio, navigation (later: catalog, search, inventory, purchases, pos, discounts, finance, customers, receipts, prescriptions, insights)
src/integrations/          contracts, registry and adapters (Phase 6)
src/components/            ui primitives, layout shell, brand
src/lib/                   supabase clients, env, formatting, safe redirects
src/proxy.ts               session refresh + route protection (Next.js 16 "proxy", formerly middleware)
supabase/migrations/       forward-only SQL, applied in filename order
supabase/tests/            SQL assertion tests (+ support/supabase_stub.sql for plain Postgres)
tests/unit/                Vitest
scripts/db-test.sh         clean rebuild + SQL tests
```

## Versions (checked 2026-12-04 from the installed packages)

Next.js 16.5.0 (App Router, Turbopack, `cacheComponents` + `partialPrefetching` on), React 19.3, TypeScript 5 strict, Tailwind CSS 4.3, @supabase/ssr 0.12, @supabase/supabase-js 2.120, Zod 4.6, Motion 14, Vitest 5, Node ≥ 22. TanStack Query is deferred to Phase 2 (first interactive list).

Next.js 16 specifics that shape the code: `middleware.ts` is now `proxy.ts`; with Cache Components, anything reading cookies or awaiting `searchParams` must sit under `<Suspense>` (every workspace page wraps its data component); route-type helpers `PageProps`/`LayoutProps` come from `next typegen`.

## Tenancy and authorization

- Every tenant-owned table has `org_id NOT NULL` and `UNIQUE (org_id, id)`. Children reference parents with **composite foreign keys** `(org_id, parent_id)`, so a cross-tenant reference fails even for privileged writers (tested).
- RLS is enabled on every exposed table. Policies call `private.is_member`, `private.has_permission`, `private.has_branch_access` — `SECURITY DEFINER`, `search_path = ''`, in a schema the Data API does not expose.
- Roles come only from `memberships → roles → role_permissions`. User metadata is never trusted for authorization.
- Mutations of identity tables go through RPCs (`create_organization`, `invite_member`, `update_membership`, `set_role_permissions`, `update_organization`) that check permission, role rank (no escalation), last-owner protection and optimistic `version`.
- `anon` has no table privileges; default privileges revoke future grants to `anon`.

## Configuration resolution (Phase 2)

fixed safeguards → organization policy → permitted branch override → permitted employee override. Unknown keys rejected; values validated against the typed registry (`src/features/settings/modules.ts` today, settings registry in Phase 2); version + actor + before/after recorded; most-restrictive wins for price and discount limits.

## Migrations

Forward-only, ordered: identity/access → settings → catalog → procurement/inventory → POS/finance/Rx → controls/insights → integrations → extensions (V4 §07). Each phase adds files; nothing is edited after it has been applied to a shared database. Rollback = a new forward migration (plus restore from backup for data loss). `scripts/db-test.sh` rebuilds an empty database from all migrations on every CI run, which is the "clean database rebuild" gate.

Local testing uses plain PostgreSQL 16 plus `supabase/tests/support/supabase_stub.sql` (auth schema, `auth.uid()`, API roles) because Docker was not available in the build environment. The stub is never applied to Supabase. Running the same tests against `supabase start` is a Phase 9 hardening task.

## Environments

| Env | Database | Notes |
|---|---|---|
| local / CI | throwaway Postgres 16 | rebuilt from migrations every run |
| staging | Supabase project `pharmacy-inventory` (ref `jsiooecbyvwrokurlxbc`, org "Musa Sir", ap-southeast-1, free plan) | synthetic data only |
| production | not created | needs Phase 9 sign-off |
