# Acceptance criteria by phase

"Not run" is never "pass". Each phase records actual results in `progress.md`.

## Phase 1 — Engineering foundation (V4 §11)
| Gate | How verified | Result (2026-12-04) |
|---|---|---|
| Clean database rebuild from migrations | `npm run test:db` on empty Postgres 16 | ✅ pass |
| Cross-tenant access denied | `supabase/tests/001_identity_rls.sql` (12 isolation assertions) | ✅ pass |
| No role escalation, last owner kept, disabled user loses access | same file | ✅ pass |
| Audit append-only, secrets redacted | same file | ✅ pass |
| Lint, typecheck, unit tests | `npm run check` | ✅ pass |
| Production build | `npm run build` | ✅ pass |
| Admin and staff can log in (real Auth) | manual/e2e against staging Supabase | ⏳ blocked until migrations are applied to staging |
| Responsive screens 390 px / 1440 px | Playwright screenshots | ⏳ see progress.md |

## Phase 2 — Studio and catalog
Add company/product without code change; the same product is reused across suppliers; correct unit selected; exact SKU/barcode first; wrong strength never auto-selected; duplicate candidates flagged; SMS/barcode flags persist OFF and server-guarded; settings version conflict detected; every change audited.

**Status (2026-12-05, local):** met in SQL tests except "correct unit selected" at the counter (POS, Phase 4) and CSV import (follow-up slice). Staging and browser checks pending.

## Phase 3 — Purchasing and inventory
Purchase 2 boxes (×100) → 200 tablets; second supplier for same product → new lot, same product; on_hand = Σ movements; double-post with the same key creates one receipt; same key + different payload → conflict; invalid/past expiry rejected; 10 paid + 2 bonus at BDT 1,000 → unit cost 83.333333 per pack, totals rounded and residual reconciled.

## Phase 4 — POS and employee policies
Sell 2 strips + 3 tablets from 200 → 177; two concurrent sales of the final unit → exactly one succeeds; 4th special discount of the Asia/Dhaka day blocked (or approved with audit); retry of checkout → one invoice; receipt totals equal line totals; cost floor enforced.

## Phase 5 — Owner and financial safeguards
Opening + cash in − refunds − expenses ± deposits = expected; mismatch recorded; return capped by original allocation; refund never edits the original sale; overcharge report appears in Action Center as an allegation; Rx files private (guessed path denied).

## Phase 6 — Integrations
Mock send/print/payment logged as mock; OFF blocks the server route; missing config prevents live enable; manual checkout works with every integration off; one outbox intent per sale; budget enforced; no secret in client bundle or logs; invalid webhook signature/replay rejected.

## Phase 7 — Intelligence
Reports reconcile with ledger; data freshness shown; restock suggestions explained and never auto-ordered; no medical advice.

## Phase 8–9
Screenshots and interaction tests at 360/390/430/768/1024/1440, both themes, reduced motion; no horizontal overflow; measured p95 search and checkout latency; backup restore drill; security review checklist.
