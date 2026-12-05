-- Phase 2 / migration 1: company and product catalog (V4 §04, V3 §03).
-- Manufacturer is not the same as supplier: one company can hold several roles.
-- Writes go only through the audited RPCs in the next migration; clients get read access via RLS.

create extension if not exists btree_gist with schema extensions;

-- ---------------------------------------------------------------- companies and roles
create table public.companies (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete restrict,
  name text not null check (length(btrim(name)) between 2 and 160),
  normalized_name text generated always as (private.normalize_text(name)) stored,
  phone text,
  email text,
  address text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  unique (org_id, id),
  unique (org_id, normalized_name)
);
create trigger companies_touch before update on public.companies
  for each row execute function private.touch_row();

create table public.company_roles (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  company_id uuid not null,
  role_type text not null check (role_type in ('manufacturer', 'supplier', 'distributor', 'importer', 'marketer')),
  created_at timestamptz not null default now(),
  unique (company_id, role_type),
  foreign key (org_id, company_id) references public.companies (org_id, id) on delete restrict
);

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  company_id uuid not null,
  contact_name text,
  phone text,
  payment_terms text,
  credit_days integer check (credit_days between 0 and 365),
  lead_days integer check (lead_days between 0 and 365),
  notes text,
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  unique (org_id, id),
  unique (org_id, company_id),
  foreign key (org_id, company_id) references public.companies (org_id, id) on delete restrict
);
create trigger suppliers_touch before update on public.suppliers
  for each row execute function private.touch_row();

-- ---------------------------------------------------------------- categories (editable hierarchy)
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete restrict,
  parent_id uuid,
  name text not null check (length(btrim(name)) between 1 and 80),
  normalized_name text generated always as (private.normalize_text(name)) stored,
  sort integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  unique (org_id, id),
  foreign key (org_id, parent_id) references public.categories (org_id, id) on delete restrict,
  check (parent_id is distinct from id)
);
-- Sibling names are unique; root categories share the nil parent.
create unique index categories_sibling_name_uq on public.categories
  (org_id, coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid), normalized_name);
create trigger categories_touch before update on public.categories
  for each row execute function private.touch_row();

create or replace function private.categories_no_cycle()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_depth integer;
begin
  if new.parent_id is null then
    return new;
  end if;
  with recursive up as (
    select c.id, c.parent_id, 1 as depth from public.categories c where c.id = new.parent_id
    union all
    select c.id, c.parent_id, up.depth + 1 from public.categories c join up on c.id = up.parent_id
    where up.depth < 20
  )
  select max(depth) into v_depth from up;
  if exists (
    with recursive up as (
      select c.id, c.parent_id from public.categories c where c.id = new.parent_id
      union all
      select c.id, c.parent_id from public.categories c join up on c.id = up.parent_id
    ) cycle id set is_cycle using path
    select 1 from up where id = new.id
  ) then
    raise exception 'A category cannot be placed inside itself' using errcode = '22023';
  end if;
  if v_depth >= 4 then
    raise exception 'Categories can be nested at most 4 levels deep' using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger categories_no_cycle before insert or update of parent_id on public.categories
  for each row execute function private.categories_no_cycle();

-- ---------------------------------------------------------------- attribute definitions (owner-defined fields)
create table public.attribute_definitions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete restrict,
  key text not null check (key ~ '^[a-z][a-z0-9_]{1,39}$'),
  label text not null check (length(btrim(label)) between 1 and 80),
  data_type text not null check (data_type in ('text', 'number', 'boolean', 'select')),
  options jsonb not null default '[]'::jsonb check (jsonb_typeof(options) = 'array'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  unique (org_id, id),
  unique (org_id, key)
);
create trigger attribute_definitions_touch before update on public.attribute_definitions
  for each row execute function private.touch_row();

-- ---------------------------------------------------------------- products
create table public.products (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete restrict,
  sku text not null check (sku ~ '^[A-Za-z0-9][A-Za-z0-9._/-]{0,39}$'),
  name text not null check (length(btrim(name)) between 2 and 160),
  normalized_name text generated always as (private.normalize_text(name)) stored,
  generic_name text,
  strength text,
  dosage_form text,
  variant text,
  product_type text not null default 'medicine'
    check (product_type in ('medicine', 'otc', 'device', 'cosmetic', 'supplement', 'baby_care', 'other')),
  rx_class text not null default 'none' check (rx_class in ('none', 'rx', 'controlled')),
  expiry_required boolean not null default true,
  category_id uuid,
  manufacturer_id uuid,
  base_unit text not null,
  attributes jsonb not null default '{}'::jsonb check (jsonb_typeof(attributes) = 'object'),
  is_active boolean not null default true,
  -- Product-only search text. Manufacturer names and aliases are joined at query time,
  -- so renaming a company or editing an alias never leaves stale search data.
  search_text text generated always as (
    coalesce(private.normalize_text(name), '') || ' ' ||
    coalesce(private.normalize_text(generic_name), '') || ' ' ||
    coalesce(private.normalize_text(strength), '') || ' ' ||
    coalesce(private.normalize_text(dosage_form), '') || ' ' ||
    coalesce(private.normalize_text(variant), '') || ' ' ||
    lower(sku)
  ) stored,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  unique (org_id, id),
  unique (org_id, sku),
  foreign key (org_id, category_id) references public.categories (org_id, id) on delete restrict,
  foreign key (org_id, manufacturer_id) references public.companies (org_id, id) on delete restrict
);
create index products_org_name_idx on public.products (org_id, normalized_name text_pattern_ops);
create index products_search_trgm on public.products using gin (search_text extensions.gin_trgm_ops);
create index products_org_lower_sku_idx on public.products (org_id, lower(sku));
create index products_manufacturer_idx on public.products (org_id, manufacturer_id);
create index products_category_idx on public.products (org_id, category_id);
create trigger products_touch before update on public.products
  for each row execute function private.touch_row();

-- Units are per product: Tablet = 1, Strip = 10, Box = 100. Exactly one base unit (multiplier 1).
create table public.product_units (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  product_id uuid not null,
  code text not null check (code ~ '^[a-z][a-z0-9_]{0,23}$'),
  label text not null check (length(btrim(label)) between 1 and 40),
  multiplier integer not null check (multiplier > 0),
  is_base boolean not null default false,
  sellable boolean not null default true,
  sealed_required boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  unique (org_id, id),
  unique (product_id, code),
  foreign key (org_id, product_id) references public.products (org_id, id) on delete restrict,
  check (not is_base or multiplier = 1),
  check (not is_base or is_active)
);
create unique index product_units_one_base on public.product_units (product_id) where is_base;
create trigger product_units_touch before update on public.product_units
  for each row execute function private.touch_row();

-- Selling prices per unit, optionally per branch, with non-overlapping validity windows.
create table public.product_prices (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  product_id uuid not null,
  unit_id uuid not null,
  branch_id uuid,
  amount numeric(14, 2) not null check (amount >= 0),
  valid_from timestamptz not null default now(),
  valid_to timestamptz,
  created_by uuid,
  created_at timestamptz not null default now(),
  unique (org_id, id),
  foreign key (org_id, product_id) references public.products (org_id, id) on delete restrict,
  foreign key (org_id, unit_id) references public.product_units (org_id, id) on delete restrict,
  foreign key (org_id, branch_id) references public.branches (org_id, id) on delete restrict,
  check (valid_to is null or valid_to > valid_from),
  constraint product_prices_no_overlap exclude using gist (
    unit_id with =,
    (coalesce(branch_id, '00000000-0000-0000-0000-000000000000'::uuid)) with =,
    tstzrange(valid_from, valid_to) with &&
  )
);
create index product_prices_product_idx on public.product_prices (org_id, product_id);

create table public.product_barcodes (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  product_id uuid not null,
  unit_id uuid,
  code text not null check (code ~ '^[A-Za-z0-9-]{4,64}$'),
  symbology text not null default 'other' check (symbology in ('ean13', 'ean8', 'upca', 'code128', 'qr', 'other')),
  created_at timestamptz not null default now(),
  unique (org_id, id),
  unique (org_id, code),
  foreign key (org_id, product_id) references public.products (org_id, id) on delete restrict,
  foreign key (org_id, unit_id) references public.product_units (org_id, id) on delete restrict
);

create table public.product_aliases (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  product_id uuid not null,
  alias text not null check (length(btrim(alias)) between 1 and 120),
  normalized_alias text generated always as (private.normalize_text(alias)) stored,
  language text not null default 'en' check (language in ('en', 'bn')),
  created_at timestamptz not null default now(),
  unique (org_id, id),
  unique (product_id, normalized_alias),
  foreign key (org_id, product_id) references public.products (org_id, id) on delete restrict
);
create index product_aliases_trgm on public.product_aliases using gin (normalized_alias extensions.gin_trgm_ops);
create index product_aliases_product_idx on public.product_aliases (org_id, product_id);

-- ---------------------------------------------------------------- integrity: unit and barcode must belong to the product
create or replace function private.unit_belongs_to_product()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.unit_id is not null and not exists (
    select 1 from public.product_units u where u.id = new.unit_id and u.product_id = new.product_id
  ) then
    raise exception 'The unit does not belong to this product' using errcode = '23503';
  end if;
  return new;
end;
$$;
create trigger product_prices_unit_check before insert or update on public.product_prices
  for each row execute function private.unit_belongs_to_product();
create trigger product_barcodes_unit_check before insert or update on public.product_barcodes
  for each row execute function private.unit_belongs_to_product();

-- Posted price rows are history: they can be closed (valid_to set once) but not rewritten or removed.
create or replace function private.product_prices_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Prices are kept as history and cannot be deleted' using errcode = '42501';
  end if;
  if new.amount is distinct from old.amount or new.unit_id is distinct from old.unit_id
     or new.branch_id is distinct from old.branch_id or new.valid_from is distinct from old.valid_from
     or new.product_id is distinct from old.product_id or old.valid_to is not null then
    raise exception 'A price can only be closed, not edited. Set a new price instead.' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger product_prices_guard before update or delete on public.product_prices
  for each row execute function private.product_prices_guard();

-- ---------------------------------------------------------------- RLS: members with catalog.view read; nobody writes directly
alter table public.companies enable row level security;
alter table public.company_roles enable row level security;
alter table public.suppliers enable row level security;
alter table public.categories enable row level security;
alter table public.attribute_definitions enable row level security;
alter table public.products enable row level security;
alter table public.product_units enable row level security;
alter table public.product_prices enable row level security;
alter table public.product_barcodes enable row level security;
alter table public.product_aliases enable row level security;

revoke all on public.companies, public.company_roles, public.suppliers, public.categories,
  public.attribute_definitions, public.products, public.product_units, public.product_prices,
  public.product_barcodes, public.product_aliases from anon;
revoke insert, update, delete, truncate on public.companies, public.company_roles, public.suppliers,
  public.categories, public.attribute_definitions, public.products, public.product_units,
  public.product_prices, public.product_barcodes, public.product_aliases from authenticated;
grant select on public.companies, public.company_roles, public.suppliers, public.categories,
  public.attribute_definitions, public.products, public.product_units, public.product_prices,
  public.product_barcodes, public.product_aliases to authenticated;

create policy "catalog readers read companies" on public.companies
  for select to authenticated using ((select private.has_permission(org_id, 'catalog.view')));
create policy "catalog readers read company roles" on public.company_roles
  for select to authenticated using ((select private.has_permission(org_id, 'catalog.view')));
create policy "catalog readers read suppliers" on public.suppliers
  for select to authenticated using ((select private.has_permission(org_id, 'catalog.view')));
create policy "catalog readers read categories" on public.categories
  for select to authenticated using ((select private.has_permission(org_id, 'catalog.view')));
create policy "catalog readers read attribute definitions" on public.attribute_definitions
  for select to authenticated using ((select private.has_permission(org_id, 'catalog.view')));
create policy "catalog readers read products" on public.products
  for select to authenticated using ((select private.has_permission(org_id, 'catalog.view')));
create policy "catalog readers read product units" on public.product_units
  for select to authenticated using ((select private.has_permission(org_id, 'catalog.view')));
create policy "catalog readers read product prices" on public.product_prices
  for select to authenticated using ((select private.has_permission(org_id, 'catalog.view')));
create policy "catalog readers read product barcodes" on public.product_barcodes
  for select to authenticated using ((select private.has_permission(org_id, 'catalog.view')));
create policy "catalog readers read product aliases" on public.product_aliases
  for select to authenticated using ((select private.has_permission(org_id, 'catalog.view')));

-- ---------------------------------------------------------------- audit every catalog change
create trigger companies_audit after insert or update or delete on public.companies
  for each row execute function private.audit_row();
create trigger company_roles_audit after insert or update or delete on public.company_roles
  for each row execute function private.audit_row();
create trigger suppliers_audit after insert or update or delete on public.suppliers
  for each row execute function private.audit_row();
create trigger categories_audit after insert or update or delete on public.categories
  for each row execute function private.audit_row();
create trigger attribute_definitions_audit after insert or update or delete on public.attribute_definitions
  for each row execute function private.audit_row();
create trigger products_audit after insert or update or delete on public.products
  for each row execute function private.audit_row();
create trigger product_units_audit after insert or update or delete on public.product_units
  for each row execute function private.audit_row();
create trigger product_prices_audit after insert or update or delete on public.product_prices
  for each row execute function private.audit_row();
create trigger product_barcodes_audit after insert or update or delete on public.product_barcodes
  for each row execute function private.audit_row();
create trigger product_aliases_audit after insert or update or delete on public.product_aliases
  for each row execute function private.audit_row();
