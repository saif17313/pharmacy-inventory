# Entity relationship design

The diagrams follow V4 §07–08. Phase 1 tables exist now (marked ✅); the rest are the agreed target and will be created phase by phase, with exact DDL written and tested when their phase starts.

## Phase 1 — identity and access (✅ implemented)

```mermaid
erDiagram
  ORGANIZATIONS ||--o{ BRANCHES : owns
  BRANCHES ||--o{ COUNTERS : has
  ORGANIZATIONS ||--o{ ROLES : defines
  ROLES ||--o{ ROLE_PERMISSIONS : grants
  PERMISSIONS ||--o{ ROLE_PERMISSIONS : granted_as
  ORGANIZATIONS ||--o{ MEMBERSHIPS : employs
  PROFILES ||--o{ MEMBERSHIPS : holds
  ROLES ||--o{ MEMBERSHIPS : assigned
  MEMBERSHIPS ||--o{ MEMBERSHIP_BRANCHES : scoped_to
  BRANCHES ||--o{ MEMBERSHIP_BRANCHES : allows
  ORGANIZATIONS ||--o{ INVITATIONS : sends
  ROLES ||--o{ INVITATIONS : offers
  ORGANIZATIONS ||--o{ AUDIT_LOGS : records
  AUTH_USERS ||--|| PROFILES : is
```

Actual SQL relationships (migration `20261204100100_identity_access.sql`):

| Child | FK | Parent | Rule |
|---|---|---|---|
| branches | org_id | organizations(id) | restrict |
| counters | (org_id, branch_id) | branches(org_id, id) | composite, restrict |
| profiles | id | auth.users(id) | cascade on auth delete |
| roles | org_id | organizations(id) | restrict; UQ(org_id, key) |
| role_permissions | (org_id, role_id) | roles(org_id, id) | composite, cascade |
| role_permissions | permission_key | permissions(key) | restrict |
| memberships | (org_id, role_id) | roles(org_id, id) | composite, restrict; UQ(org_id, user_id) |
| memberships | user_id | profiles(id) | restrict |
| membership_branches | (org_id, membership_id), (org_id, branch_id) | memberships, branches | composite both sides |
| invitations | (org_id, role_id) | roles(org_id, id) | composite; one pending per (org, lower(email)) |
| audit_logs | org_id | organizations(id) | append-only trigger |

## Target model (Phases 2–7)

```mermaid
erDiagram
  ORGANIZATIONS ||--o{ COMPANIES : registers
  COMPANIES ||--o{ COMPANY_ROLES : plays
  COMPANIES ||--o| SUPPLIERS : commercial_profile
  COMPANIES ||--o{ PRODUCTS : manufactures
  CATEGORIES ||--o{ CATEGORIES : parent_of
  CATEGORIES ||--o{ PRODUCTS : groups
  PRODUCTS ||--o{ PRODUCT_UNITS : defines
  PRODUCTS ||--o{ PRODUCT_PRICES : priced
  PRODUCTS ||--o{ PRODUCT_BARCODES : identifies
  PRODUCTS ||--o{ PRODUCT_ALIASES : known_as
  PRODUCTS ||--|| PRODUCT_SEARCH_DOCUMENTS : indexed_by
  PRODUCTS ||--o{ PRODUCT_SUPPLIERS : sourced_from
  SUPPLIERS ||--o{ PURCHASE_RECEIPTS : supplies
  BRANCHES ||--o{ PURCHASE_RECEIPTS : receives
  PURCHASE_RECEIPTS ||--|{ PURCHASE_ITEMS : contains
  PURCHASE_ITEMS ||--o{ INVENTORY_LOTS : creates
  INVENTORY_LOTS ||--o{ STOCK_BALANCES : located_at
  STOCK_LOCATIONS ||--o{ STOCK_BALANCES : holds
  STOCK_BALANCES ||--o{ STOCK_MOVEMENTS : ledger
  BRANCHES ||--o{ SALES : posts
  MEMBERSHIPS ||--o{ SALES : performs
  SALES ||--|{ SALE_ITEMS : contains
  SALE_ITEMS ||--|{ SALE_ALLOCATIONS : consumes
  STOCK_BALANCES ||--o{ SALE_ALLOCATIONS : source
  SALES ||--o{ PAYMENTS : settles
  SALES ||--o{ DISCOUNT_USAGE : consumes
  SALES ||--o{ RECEIPT_TOKENS : verifies
  SALES ||--o{ NOTIFICATION_OUTBOX : queues
  SALES ||--o{ SALES_RETURNS : reversed_by
  CASH_SHIFTS ||--o{ CASH_EVENTS : records
  CUSTOMERS ||--o{ CUSTOMER_LEDGER : owes
```

Invariants (enforced in SQL, tested per phase): on_hand = Σ posted movement deltas; 0 ≤ reserved ≤ on_hand; allocation sum = qty × multiplier snapshot; tender + permitted due = total; returns ≤ posted eligible quantity; idempotency = unique request key + payload hash (same key, different payload → conflict).
