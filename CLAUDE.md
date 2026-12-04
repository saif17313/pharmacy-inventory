# Smart Pharmacy OS — project rules

Read `docs/requirements.md` (coverage matrix) and `docs/progress.md` (current phase) first. The specs are the V4 implementation spec + V3 blueprint; V4 wins on conflicts.

## Non-negotiables
- Stock never negative; on_hand = Σ posted movement deltas; posted sales/purchases are immutable (reversals only).
- Expired/recalled/quarantined lots are never sellable; mandatory Rx checks cannot be disabled.
- All money/stock postings are single-transaction RPCs: authorized in SQL, idempotent (request key + payload hash), audited.
- Integer smallest-sellable base units; numeric(14,2) posted amounts; numeric(18,6) unit cost; snapshots on transactions.
- BDT; business date Asia/Dhaka; timestamps UTC.
- Manual payments are never shown as verified settlements. No automated clinical advice. No real patient data.
- SMS (not OTP), barcode, thermal print, card terminal default OFF; mocks are labelled mock.
- No secrets in the client, logs, git, or audit payloads. No paid provider calls without owner approval.

## Engineering
- Next.js 16: `src/proxy.ts` (not middleware); request-time data under `<Suspense>` (Cache Components on). Check `node_modules/next/dist/docs/` before using an API you are unsure of.
- Every tenant table: `org_id`, `UNIQUE (org_id, id)`, composite FKs, RLS using `private.*` helpers. Mutations through `SECURITY DEFINER` RPCs with `search_path = ''`, permission checks, `revoke … from public, anon`.
- Migrations are forward-only and never edited once applied to staging. Add SQL tests in `supabase/tests/` for every RPC/policy.
- Hide routes from later phases (`src/features/navigation/nav.ts`); no dead buttons.
- Before committing: `npm run check && npm run test:db && npm run build`.
- One phase or vertical slice per PR; update `docs/progress.md` with actual test results.
