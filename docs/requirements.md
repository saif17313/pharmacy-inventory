# Requirements and coverage matrix

Source of truth: *Smart Pharmacy OS Implementation V4.0* (04 Dec 2026), which extends *Technical Blueprint V3.0* (29 Nov 2026), executed under the *Claude Master Prompt*. V4 wins where the two differ; every V3 capability is retained.

Status legend: **Done** = built and tested in this repo · **Partial** = foundation built, workflow pending · **Planned** = assigned to a phase, nothing built yet. Delivery levels (V4 §01): CORE = works on real Supabase data; READY = config screen, typed adapter, mock and tests, live connection later; LATER = schema seam and contract only.

## Module coverage

| # | Requirement (V4 ref) | Delivery | Default | Tables | RPC / API | Route | Permission | Acceptance test | Phase | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Individual staff login, reset password (§02, §10) | CORE | on | auth.users, profiles | Supabase Auth, `/auth/callback`, `/auth/confirm` | /login, /signup, /reset-password, /update-password | — | e2e login (P1 gate) | 1 | Partial (UI + actions done; e2e pending a reachable Supabase) |
| 2 | Organization + branch + counter, tenant-safe (§07A) | CORE | — | organizations, branches, counters | create_organization, update_organization | /onboarding, /studio/general | studio.business.manage | 001 SQL: isolation, composite FK | 1 | Done |
| 3 | Roles, granular permissions, role templates (§03) | CORE | 4 templates | roles, permissions, role_permissions | set_role_permissions | /studio/permissions | studio.roles.manage | 001 SQL: escalation | 1 | Done |
| 4 | Memberships, branch scope, employee disable (§03) | CORE | — | memberships, membership_branches | update_membership, list_team | /studio/team | studio.team.manage | 001 SQL: disable, last owner | 1 | Done |
| 5 | Invite employees (§03) | CORE | — | invitations | invite_member, revoke_invitation, auth trigger | /studio/team | studio.team.manage | 001 SQL: auto-join | 1 | Done (no e-mail sending yet) |
| 6 | Append-only audit with redaction (§03, §07D) | CORE | mandatory | audit_logs | private.write_audit, audit triggers | /studio/audit | audit.view | 001 SQL: no update/delete, redaction | 1 | Done |
| 7 | Typed module registry, defaults, mandatory safeguards (§03) | CORE | per registry | module_definitions, module_settings, module_readiness | set_module_enabled | /studio/modules | studio.modules.manage | unit: modules.test; 003 SQL: SMS/barcode OFF and guarded, mandatory, LATER, stale version | 2 | Done |
| 8 | Config resolution org → branch → role, versioned, audited (§03) | CORE | — | setting_definitions, settings | configure_setting, get_workspace_settings | /studio/policies | studio.policies.manage | 003 SQL: strictest limit wins, clear falls back, stale version, audit | 2 | Done (per-employee overrides not built; role level only) |
| 9 | Appearance, page visibility/order, dashboard widgets (§03) | CORE | light theme | settings (appearance.*, pages.hidden) | configure_setting | /studio/appearance | studio.appearance.manage | 003 SQL + unit: nav hides pages | 2 | Partial (theme, language default, hidden pages done; page order and dashboard widgets pending; Bangla UI later) |
| 10 | Companies with manufacturer/distributor/supplier roles (§04) | CORE | — | companies, company_roles, suppliers | save_company, save_supplier | /catalog/companies | catalog.manage, suppliers.manage | 002 SQL: dup normalized name, supplier role | 2 | Done |
| 11 | Nested categories, no cycles (§04) | CORE | — | categories | save_category | /catalog/categories | catalog.manage | 002 SQL: cycle and depth rejected | 2 | Done (no preset tree yet) |
| 12 | Product master, SKU, structured identity, duplicate review (§04) | CORE | — | products (attributes jsonb), attribute_definitions | save_product, find_product_duplicates, save_attribute_definition | /catalog, /catalog/[id], /studio/catalog | catalog.manage | 002 SQL: duplicates, SKU, attributes, hidden field kept; 003: manufacturer rule | 2 | Done |
| 13 | Units with integer multipliers, barcode per unit (§04) | CORE | — | product_units, product_barcodes | save_product | /catalog/[id] | catalog.manage | 002 SQL: one base unit, multiplier immutable; unit: checkUnits | 2 | Done |
| 14 | Price periods (§07A) | CORE | — | product_prices | set_product_price | /catalog/[id] | catalog.manage | 002 SQL: no overlap, history kept, 2 decimals | 2 | Done |
| 15 | Aliases incl. Bangla, ranked search, pg_trgm (§04) | CORE | — | product_aliases, products.search_text | search_products | /catalog (POS and stock-in in Phases 3–4) | catalog.view | 002 SQL ranking set: exact SKU/barcode first, strength mismatch last, typo, Bangla alias | 2 | Done (latency not measured yet) |
| 16 | CSV staged import with preview (§04) | CORE | — | import staging | import RPC | /studio/catalog | catalog.manage | e2e | 2 | Planned (moved to a follow-up Phase 2 slice) |
| 17 | Shelf locations, inventory policies (§05) | CORE | — | stock_locations, inventory_policies | — | /inventory | inventory.view | SQL: no cycles | 3 | Planned |
| 18 | Purchase draft → post, paid/bonus, idempotent (§05) | CORE | — | purchase_receipts, purchase_items | post_purchase | /purchases | inventory.receive | 2 boxes→200; double-post | 3 | Planned |
| 19 | Lots as cost layers, balances, append-only ledger (§05, §08) | CORE | mandatory | inventory_lots, stock_balances, stock_movements | via RPCs only | /inventory | inventory.view | invariant on_hand = Σ deltas | 3 | Planned |
| 20 | FEFO suggest + human lot confirm; expired/quarantined blocked (§05) | CORE | mandatory | inventory_lots.status | quote_checkout | POS | pos.sell | expiry blocked | 3–4 | Planned |
| 21 | Physical blind count, approved adjustments (§05) | CORE | — | stock_audits, audit_items, stock_adjustments | approve_adjustment | /inventory/counts | inventory.count / adjust_approve | SQL | 3 | Planned |
| 22 | Supplier returns, payments, dues (§05) | CORE | — | supplier_returns(+items), supplier_payments, v_supplier_due | — | /suppliers | suppliers.manage | return cap | 3/5 | Planned |
| 23 | Quarantine and disposal (§05) | CORE | — | quarantine_events | — | /inventory | inventory.adjust_approve | SQL | 3 | Planned |
| 24 | Purchase attachments, private storage (§05) | CORE | optional | attachments, purchase_attachments | /api/uploads | /purchases | inventory.receive | storage policy test | 3 | Planned |
| 25 | POS cart, hold/resume, unit sheet, sticky checkout (§06) | CORE | on | held_carts(+items), sales, sale_items, sale_allocations | quote_checkout, post_sale | /pos | pos.sell, pos.hold | 2 strips+3 tabs = −23; concurrency | 4 | Planned |
| 26 | Default/special discount, daily quota (Asia/Dhaka), cost floor, approvals (§06) | CORE | 5% / 12% / 3 per day | discount_policies, discount_usage, discount_quota_counters, approval_requests | post_sale | /pos, /studio/policies | pos.discount_special/override | 4th blocked; tz boundary | 4 | Planned |
| 27 | Payments: cash/bKash/Nagad/card/bank/split/due; manual ≠ verified (§06) | CORE | manual | payments, payment_attempts | post_sale | /pos | pos.sell | tender+due=total | 4 | Planned |
| 28 | Official invoice, immutable totals (§06) | CORE | mandatory | sales | post_sale | /sales/[id] | sales.view_* | retry → one invoice | 4 | Planned |
| 29 | Cash shifts, events, expenses, reconciliation (§06) | CORE | on | cash_shifts, cash_events, expenses | close_shift | /finance | finance.shift | closing math | 5 | Planned |
| 30 | Returns/refunds/voids without editing original (§06) | CORE | — | sales_returns, return_lines | post_return, void_sale | /sales/[id] | sales.return_* | cap; quota policy | 5 | Planned |
| 31 | Customer ledger/due, consent, minimal data (§06) | CORE | off | customers, customer_ledger | — | /customers | customers.manage | SQL | 5 | Planned |
| 32 | Reservations with atomic expiry (§06) | CORE | off | reservations(+items) | reserve_stock, release_reservation | /customers | customers.manage | no negative available | 5 | Planned |
| 33 | Delivery record (manual) (§06) | CORE | off | delivery_orders | — | /sales | — | — | 5 | Planned |
| 34 | Prescription attachment + mandatory verification (§01) | CORE (restricted) | attachments off, checks on | prescriptions, sale_prescriptions | post_sale | /pos | rx.view, rx.verify | private storage | 5 | Planned (synthetic only) |
| 35 | QR receipt token, minimal verification page, overcharge report (§06) | CORE | on | receipt_tokens, customer_reports | get_receipt, report_discrepancy | /r/[token] | public, rate-limited | allegation → Action Center | 5 | Planned |
| 36 | Low stock, expiry, lost sales, dead stock, smart restock, supplier insights, daily brief, Action Center (§06) | CORE | on | notifications, owner_tasks, unfulfilled_requests, v_* views | SQL views/RPC | /alerts, /reports, /home | alerts.*, reports.* | reports reconcile with ledger | 7 | Planned |
| 37 | Employee analytics without fraud claims (§06) | CORE | on | views | — | /reports | finance.view | — | 7 | Planned |
| 38 | Integration Hub: registry, setup/test/mock, states, masked secrets (§09) | READY | off | integration_configs, devices, device_pairings, integration_events | update_integration, test_connection | /studio/integrations | studio.integrations.manage | OFF blocks server route | 6 | Planned |
| 39 | SMS receipt outbox, budget, consent, no OTP (§09) | READY | **off** | notification_outbox, sms_deliveries, integration_budgets | claim_outbox | /studio/integrations | — | one intent; sale survives failure | 6 | Planned |
| 40 | Barcode keyboard-wedge + camera adapter (§09) | READY | **off** | product_barcodes, devices | — | /pos | pos.sell | permission denied → manual | 6 | Planned |
| 41 | Thermal print 58/80mm, browser print, bridge contract (§09) | READY | off | print_jobs | — | /sales/[id]/print | — | requested ≠ confirmed | 6 | Planned |
| 42 | Payment terminal/gateway, signed webhooks, no PAN/CVV (§09) | READY | off | payment_attempts, integration_events | provider_webhook | /api/webhooks | — | bad signature/replay rejected | 6 | Planned |
| 43 | Customer display via scoped pairing (§09) | READY | off | device_pairings | — | /display | — | — | 6 | Planned |
| 44 | OCR draft (no auto-post), AI read-only, voice (§09) | READY | off | ocr_jobs, ocr_draft_items, ai_usage_logs | — | — | — | mock labelled mock | 6 | Planned |
| 45 | Visual shelf map (§01) | READY | off | shelf_layouts | — | /inventory/map | — | — | 7 | Planned |
| 46 | Precision Monochrome design system, mobile-first, motion, reduced motion (§10) | CORE | — | — | — | all | — | screenshots 360/390/430/768/1024/1440 | 1→8 | Partial (tokens, shell, auth stage) |
| 47 | English/Bangla localization architecture (§10) | CORE | en | profiles.locale | — | all | — | — | 2 | Partial (locale column, Bengali font) |
| 48 | Multi-branch transfers, offline, IoT, ecommerce (§01) | LATER | off | documented seams only | — | — | — | — | 10 | Planned (schema seam via org/branch FKs) |
| 49 | CI: lint, types, unit, SQL tests, build (§12) | CORE | — | — | — | — | — | GitHub Actions | 1 | Done locally; CI file ready, repo pending |
| 50 | Staging, CSP/security headers, backups, restore drill, load test (§13) | — | — | — | — | — | — | — | 9 | Planned |

## Business rules carried as invariants (cannot be toggled)

Stock never negative; on_hand = Σ posted movement deltas; posted sales/purchases immutable (reversal records only); expired/recalled/quarantined lots unsellable; mandatory Rx checks independent of attachments; audit always on; manual payments never shown as verified settlement; historical prices, conversions, costs, discounts and policy versions snapshotted; BDT numeric(14,2) for posted amounts, numeric(18,6) for unit cost; integer base units; Asia/Dhaka business date, UTC at rest; no automated clinical recommendations; no real patient data in demo.

## Open questions for the owner (do not block Phase 1–2)

1. Expiry-date interpretation for month-only labels (end of month vs first of month) — needs pharmacist decision before Phase 3.
2. Tax/VAT handling and rounding policy — needs accountant before Phase 4 totals are final.
3. Which SMS provider (BulkSMSBD or other), sender ID/masking — Phase 6, needs contract and credits.
4. Actual scanner, printer and card terminal models — Phase 6.
5. Hosting region and Bangladesh privacy/DGDA requirements before real patient data — Phase 9.
