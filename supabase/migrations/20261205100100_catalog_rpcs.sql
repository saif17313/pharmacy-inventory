-- Phase 2 / migration 2: catalog commands and ranked product search.
-- Every command: SECURITY DEFINER, search_path = '', permission check in SQL, optimistic version
-- check on edits, audit through the row triggers. Unknown fields in payloads are ignored, never trusted.

create or replace function private.require_permission(p_org uuid, p_permission text, p_message text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.has_permission(p_org, p_permission) then
    raise exception '%', p_message using errcode = '42501';
  end if;
end;
$$;

create or replace function private.stale(p_entity text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'This % was changed by someone else. Reload and try again.', p_entity using errcode = '40001';
end;
$$;

-- ---------------------------------------------------------------- companies
create or replace function public.save_company(
  p_org uuid,
  p_id uuid,
  p_name text,
  p_roles text[],
  p_phone text default null,
  p_email text default null,
  p_address text default null,
  p_is_active boolean default true,
  p_expected_version integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_version integer;
  v_roles text[] := coalesce(p_roles, '{}');
begin
  perform private.require_permission(p_org, 'catalog.manage', 'You do not have permission to edit companies');
  if cardinality(v_roles) = 0 then
    raise exception 'Choose at least one role for the company' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(v_roles) r
             where r not in ('manufacturer', 'supplier', 'distributor', 'importer', 'marketer')) then
    raise exception 'Unknown company role' using errcode = '22023';
  end if;
  if exists (select 1 from public.companies c where c.org_id = p_org
             and c.normalized_name = private.normalize_text(p_name) and c.id is distinct from p_id) then
    raise exception 'A company named "%" already exists', btrim(p_name) using errcode = '23505';
  end if;

  if p_id is null then
    insert into public.companies (org_id, name, phone, email, address, is_active)
    values (p_org, btrim(p_name), nullif(btrim(p_phone), ''), nullif(lower(btrim(p_email)), ''),
            nullif(btrim(p_address), ''), coalesce(p_is_active, true))
    returning id, version into v_id, v_version;
  else
    update public.companies
    set name = btrim(p_name), phone = nullif(btrim(p_phone), ''), email = nullif(lower(btrim(p_email)), ''),
        address = nullif(btrim(p_address), ''), is_active = coalesce(p_is_active, true)
    where id = p_id and org_id = p_org and version = p_expected_version
    returning id, version into v_id, v_version;
    if v_id is null then
      perform private.stale('company');
    end if;
    if 'supplier' <> all (v_roles) and exists (select 1 from public.suppliers s where s.company_id = v_id) then
      raise exception 'This company has supplier terms. Mark the supplier inactive instead of removing the role.'
        using errcode = '22023';
    end if;
    delete from public.company_roles where company_id = v_id and role_type <> all (v_roles);
  end if;

  insert into public.company_roles (org_id, company_id, role_type)
  select p_org, v_id, r from (select distinct unnest(v_roles) as r) x
  on conflict (company_id, role_type) do nothing;

  return jsonb_build_object('id', v_id, 'version', v_version);
end;
$$;

-- ---------------------------------------------------------------- suppliers (a company with the supplier role + terms)
create or replace function public.save_supplier(
  p_org uuid,
  p_company_id uuid,
  p_contact_name text default null,
  p_phone text default null,
  p_payment_terms text default null,
  p_credit_days integer default null,
  p_lead_days integer default null,
  p_notes text default null,
  p_status text default 'active',
  p_expected_version integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_version integer;
begin
  perform private.require_permission(p_org, 'suppliers.manage', 'You do not have permission to edit suppliers');
  if not exists (select 1 from public.company_roles r where r.org_id = p_org and r.company_id = p_company_id
                 and r.role_type = 'supplier') then
    raise exception 'Give this company the supplier role first' using errcode = '22023';
  end if;

  select id into v_id from public.suppliers where org_id = p_org and company_id = p_company_id;
  if v_id is null then
    insert into public.suppliers (org_id, company_id, contact_name, phone, payment_terms, credit_days, lead_days, notes, status)
    values (p_org, p_company_id, nullif(btrim(p_contact_name), ''), nullif(btrim(p_phone), ''),
            nullif(btrim(p_payment_terms), ''), p_credit_days, p_lead_days, nullif(btrim(p_notes), ''),
            coalesce(p_status, 'active'))
    returning id, version into v_id, v_version;
  else
    update public.suppliers
    set contact_name = nullif(btrim(p_contact_name), ''), phone = nullif(btrim(p_phone), ''),
        payment_terms = nullif(btrim(p_payment_terms), ''), credit_days = p_credit_days, lead_days = p_lead_days,
        notes = nullif(btrim(p_notes), ''), status = coalesce(p_status, 'active')
    where id = v_id and version = p_expected_version
    returning version into v_version;
    if v_version is null then
      perform private.stale('supplier');
    end if;
  end if;
  return jsonb_build_object('id', v_id, 'version', v_version);
end;
$$;

-- ---------------------------------------------------------------- categories
create or replace function public.save_category(
  p_org uuid,
  p_id uuid,
  p_name text,
  p_parent_id uuid default null,
  p_sort integer default 0,
  p_is_active boolean default true,
  p_expected_version integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_version integer;
begin
  perform private.require_permission(p_org, 'catalog.manage', 'You do not have permission to edit categories');
  if exists (
    select 1 from public.categories c
    where c.org_id = p_org and c.normalized_name = private.normalize_text(p_name)
      and c.parent_id is not distinct from p_parent_id and c.id is distinct from p_id
  ) then
    raise exception 'A category named "%" already exists here', btrim(p_name) using errcode = '23505';
  end if;

  if p_id is null then
    insert into public.categories (org_id, parent_id, name, sort, is_active)
    values (p_org, p_parent_id, btrim(p_name), coalesce(p_sort, 0), coalesce(p_is_active, true))
    returning id, version into v_id, v_version;
  else
    update public.categories
    set parent_id = p_parent_id, name = btrim(p_name), sort = coalesce(p_sort, 0), is_active = coalesce(p_is_active, true)
    where id = p_id and org_id = p_org and version = p_expected_version
    returning id, version into v_id, v_version;
    if v_id is null then
      perform private.stale('category');
    end if;
  end if;
  return jsonb_build_object('id', v_id, 'version', v_version);
end;
$$;

-- ---------------------------------------------------------------- attribute definitions
create or replace function public.save_attribute_definition(
  p_org uuid,
  p_id uuid,
  p_key text,
  p_label text,
  p_data_type text,
  p_options jsonb default '[]'::jsonb,
  p_is_active boolean default true,
  p_expected_version integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_version integer;
begin
  perform private.require_permission(p_org, 'catalog.manage', 'You do not have permission to edit product fields');
  if p_data_type = 'select' and jsonb_array_length(coalesce(p_options, '[]')) = 0 then
    raise exception 'A list field needs at least one option' using errcode = '22023';
  end if;
  if p_id is null then
    insert into public.attribute_definitions (org_id, key, label, data_type, options, is_active)
    values (p_org, p_key, btrim(p_label), p_data_type, coalesce(p_options, '[]'), coalesce(p_is_active, true))
    returning id, version into v_id, v_version;
  else
    -- The key and type are fixed once created, so saved product values stay valid.
    update public.attribute_definitions
    set label = btrim(p_label), options = coalesce(p_options, '[]'), is_active = coalesce(p_is_active, true)
    where id = p_id and org_id = p_org and version = p_expected_version
    returning id, version into v_id, v_version;
    if v_id is null then
      perform private.stale('product field');
    end if;
  end if;
  return jsonb_build_object('id', v_id, 'version', v_version);
end;
$$;

create or replace function private.validate_attributes(p_org uuid, p_attrs jsonb)
returns void
language plpgsql
stable
set search_path = ''
as $$
declare
  v_key text;
  v_value jsonb;
  v_def public.attribute_definitions;
begin
  for v_key, v_value in select key, value from jsonb_each(coalesce(p_attrs, '{}'::jsonb)) loop
    select * into v_def from public.attribute_definitions d where d.org_id = p_org and d.key = v_key and d.is_active;
    if v_def.id is null then
      raise exception 'Unknown product field "%"', v_key using errcode = '22023';
    end if;
    if jsonb_typeof(v_value) = 'null' then
      continue;
    end if;
    if (v_def.data_type in ('text', 'select') and jsonb_typeof(v_value) <> 'string')
       or (v_def.data_type = 'number' and jsonb_typeof(v_value) <> 'number')
       or (v_def.data_type = 'boolean' and jsonb_typeof(v_value) <> 'boolean') then
      raise exception 'Field "%" expects a % value', v_def.label, v_def.data_type using errcode = '22023';
    end if;
    if v_def.data_type = 'select' and not (v_def.options @> jsonb_build_array(v_value)) then
      raise exception 'Field "%" does not allow that option', v_def.label using errcode = '22023';
    end if;
  end loop;
end;
$$;

-- ---------------------------------------------------------------- duplicate detection
-- Possible duplicates: same manufacturer (or both unknown) + similar normalized name + same strength + same form.
create or replace function public.find_product_duplicates(
  p_org uuid,
  p_name text,
  p_manufacturer_id uuid,
  p_strength text,
  p_dosage_form text,
  p_exclude_id uuid default null
)
returns table (id uuid, sku text, name text, strength text, dosage_form text, manufacturer text, is_active boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_permission(p_org, 'catalog.view', 'You do not have permission to view the catalog');
  return query
  select p.id, p.sku, p.name, p.strength, p.dosage_form, c.name, p.is_active
  from public.products p
  left join public.companies c on c.id = p.manufacturer_id
  where p.org_id = p_org
    and p.id is distinct from p_exclude_id
    and p.manufacturer_id is not distinct from p_manufacturer_id
    and coalesce(private.normalize_text(p.strength), '') = coalesce(private.normalize_text(p_strength), '')
    and coalesce(private.normalize_text(p.dosage_form), '') = coalesce(private.normalize_text(p_dosage_form), '')
    and (p.normalized_name = private.normalize_text(p_name)
         or extensions.similarity(p.normalized_name, private.normalize_text(p_name)) >= 0.6)
  order by p.normalized_name, p.id
  limit 10;
end;
$$;

-- ---------------------------------------------------------------- products (master + units + aliases + barcodes, one transaction)
-- p_product: {sku?, name, generic_name, strength, dosage_form, variant, product_type, rx_class, expiry_required,
--             category_id, manufacturer_id, attributes, is_active,
--             units: [{code, label, multiplier, sellable, sealed_required, is_active}],   -- exactly one with multiplier 1
--             aliases: [{alias, language}], barcodes: [{code, symbology, unit_code}]}
create or replace function public.save_product(
  p_org uuid,
  p_id uuid,
  p_product jsonb,
  p_expected_version integer default null,
  p_allow_duplicate boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_version integer;
  v_sku text := nullif(btrim(p_product ->> 'sku'), '');
  v_name text := btrim(coalesce(p_product ->> 'name', ''));
  v_manufacturer uuid := nullif(p_product ->> 'manufacturer_id', '')::uuid;
  v_category uuid := nullif(p_product ->> 'category_id', '')::uuid;
  v_units jsonb := coalesce(p_product -> 'units', '[]'::jsonb);
  v_base text;
  v_unit jsonb;
  v_existing public.product_units;
  v_dupes integer;
begin
  perform private.require_permission(p_org, 'catalog.manage', 'You do not have permission to edit products');

  if length(v_name) < 2 then
    raise exception 'Product name must have at least 2 characters' using errcode = '22023';
  end if;
  if v_manufacturer is not null and not exists (
    select 1 from public.company_roles r where r.org_id = p_org and r.company_id = v_manufacturer
      and r.role_type in ('manufacturer', 'marketer', 'importer')
  ) then
    raise exception 'Choose a company that has the manufacturer, marketer or importer role' using errcode = '22023';
  end if;
  -- Owner rule (Studio > Catalog): medicines need a manufacturer. Defined in the settings migration; resolved at call time.
  if v_manufacturer is null
    and coalesce(nullif(p_product ->> 'product_type', ''),
                 (select p.product_type from public.products p where p.org_id = p_org and p.id = p_id), 'medicine') = 'medicine'
    and coalesce((private.effective_setting(p_org, 'catalog.require_manufacturer', null, null))::boolean, false) then
    raise exception 'Choose a manufacturer. This pharmacy requires one for every medicine.' using errcode = '22023';
  end if;
  if v_category is not null and not exists (select 1 from public.categories c where c.org_id = p_org and c.id = v_category) then
    raise exception 'Unknown category' using errcode = '22023';
  end if;
  perform private.validate_attributes(p_org, p_product -> 'attributes');

  -- Units: codes unique, exactly one base unit with multiplier 1.
  if jsonb_typeof(v_units) <> 'array' or jsonb_array_length(v_units) = 0 then
    raise exception 'Add at least the base unit (for example Tablet = 1)' using errcode = '22023';
  end if;
  if (select count(*) from jsonb_array_elements(v_units) u where (u ->> 'multiplier')::integer = 1) <> 1 then
    raise exception 'Exactly one unit must have a quantity of 1 (the base unit)' using errcode = '22023';
  end if;
  if (select count(distinct u ->> 'code') from jsonb_array_elements(v_units) u) <> jsonb_array_length(v_units) then
    raise exception 'Unit codes must be different' using errcode = '22023';
  end if;
  select u ->> 'code' into v_base from jsonb_array_elements(v_units) u where (u ->> 'multiplier')::integer = 1;

  -- Duplicate review: same manufacturer + similar name + same strength + same form.
  -- Checked on create, and on edit only when those identity fields change.
  if p_id is null or exists (
    select 1 from public.products p where p.id = p_id and (
      p.normalized_name is distinct from private.normalize_text(v_name)
      or p.manufacturer_id is distinct from v_manufacturer
      or private.normalize_text(p.strength) is distinct from private.normalize_text(p_product ->> 'strength')
      or private.normalize_text(p.dosage_form) is distinct from private.normalize_text(p_product ->> 'dosage_form'))
  ) then
    select count(*) into v_dupes from public.find_product_duplicates(
      p_org, v_name, v_manufacturer, p_product ->> 'strength', p_product ->> 'dosage_form', p_id);
  end if;
  if coalesce(v_dupes, 0) > 0 and not coalesce(p_allow_duplicate, false) then
    raise exception 'This looks like an existing product (% possible match). Review it, or confirm it is a different variant.', v_dupes
      using errcode = '23505', hint = 'possible_duplicate';
  end if;

  if v_sku is not null and exists (
    select 1 from public.products p where p.org_id = p_org and lower(p.sku) = lower(v_sku) and p.id is distinct from p_id
  ) then
    raise exception 'SKU "%" is already used by another product', v_sku using errcode = '23505';
  end if;

  if p_id is null then
    insert into public.products (
      org_id, sku, name, generic_name, strength, dosage_form, variant, product_type, rx_class, expiry_required,
      category_id, manufacturer_id, base_unit, attributes, is_active, created_by
    ) values (
      p_org,
      coalesce(v_sku, 'P-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))),
      v_name,
      nullif(btrim(p_product ->> 'generic_name'), ''),
      nullif(btrim(p_product ->> 'strength'), ''),
      nullif(btrim(p_product ->> 'dosage_form'), ''),
      nullif(btrim(p_product ->> 'variant'), ''),
      coalesce(nullif(p_product ->> 'product_type', ''), 'medicine'),
      coalesce(nullif(p_product ->> 'rx_class', ''), 'none'),
      coalesce((p_product ->> 'expiry_required')::boolean, true),
      v_category, v_manufacturer, v_base,
      coalesce(p_product -> 'attributes', '{}'::jsonb),
      coalesce((p_product ->> 'is_active')::boolean, true),
      auth.uid()
    )
    returning id into v_id;
  else
    update public.products set
      sku = coalesce(v_sku, sku),
      name = v_name,
      generic_name = nullif(btrim(p_product ->> 'generic_name'), ''),
      strength = nullif(btrim(p_product ->> 'strength'), ''),
      dosage_form = nullif(btrim(p_product ->> 'dosage_form'), ''),
      variant = nullif(btrim(p_product ->> 'variant'), ''),
      product_type = coalesce(nullif(p_product ->> 'product_type', ''), product_type),
      rx_class = coalesce(nullif(p_product ->> 'rx_class', ''), rx_class),
      expiry_required = coalesce((p_product ->> 'expiry_required')::boolean, expiry_required),
      category_id = v_category,
      manufacturer_id = v_manufacturer,
      -- Values of fields the owner has since hidden are kept; active fields come from the form.
      attributes = coalesce((
        select jsonb_object_agg(e.key, e.value) from jsonb_each(attributes) e
        where not exists (select 1 from public.attribute_definitions d where d.org_id = p_org and d.key = e.key and d.is_active)
      ), '{}'::jsonb) || jsonb_strip_nulls(coalesce(p_product -> 'attributes', '{}'::jsonb)),
      is_active = coalesce((p_product ->> 'is_active')::boolean, is_active)
    where id = p_id and org_id = p_org and version = p_expected_version
    returning id into v_id;
    if v_id is null then
      perform private.stale('product');
    end if;
    if exists (select 1 from public.product_units u where u.product_id = v_id and u.is_base and u.code <> v_base) then
      raise exception 'The base unit cannot be changed after the product is created' using errcode = '22023';
    end if;
  end if;

  -- Upsert units by code. A unit's quantity is fixed once created (stock history depends on it);
  -- units left out of the payload are deactivated, never deleted.
  for v_unit in select * from jsonb_array_elements(v_units) loop
    select * into v_existing from public.product_units u where u.product_id = v_id and u.code = v_unit ->> 'code';
    if v_existing.id is null then
      insert into public.product_units (org_id, product_id, code, label, multiplier, is_base, sellable, sealed_required)
      values (
        p_org, v_id, v_unit ->> 'code', btrim(v_unit ->> 'label'), (v_unit ->> 'multiplier')::integer,
        (v_unit ->> 'multiplier')::integer = 1,
        coalesce((v_unit ->> 'sellable')::boolean, true),
        coalesce((v_unit ->> 'sealed_required')::boolean, false)
      );
    else
      if v_existing.multiplier <> (v_unit ->> 'multiplier')::integer then
        raise exception 'The quantity of unit "%" cannot change. Add a new unit instead.', v_existing.label
          using errcode = '22023';
      end if;
      update public.product_units set
        label = btrim(v_unit ->> 'label'),
        sellable = coalesce((v_unit ->> 'sellable')::boolean, sellable),
        sealed_required = coalesce((v_unit ->> 'sealed_required')::boolean, sealed_required),
        is_active = true
      where id = v_existing.id
        and (label, sellable, sealed_required, is_active) is distinct from
            (btrim(v_unit ->> 'label'), coalesce((v_unit ->> 'sellable')::boolean, sellable),
             coalesce((v_unit ->> 'sealed_required')::boolean, sealed_required), true);
    end if;
    v_existing := null;
  end loop;
  update public.product_units u set is_active = false
  where u.product_id = v_id and not u.is_base and u.is_active
    and u.code not in (select x ->> 'code' from jsonb_array_elements(v_units) x);

  -- Aliases and barcodes are replaced as sets when provided.
  if p_product ? 'aliases' then
    delete from public.product_aliases a where a.product_id = v_id
      and a.normalized_alias not in (
        select private.normalize_text(x ->> 'alias') from jsonb_array_elements(p_product -> 'aliases') x);
    insert into public.product_aliases (org_id, product_id, alias, language)
    select p_org, v_id, btrim(x ->> 'alias'), coalesce(nullif(x ->> 'language', ''), 'en')
    from jsonb_array_elements(p_product -> 'aliases') x
    where private.normalize_text(x ->> 'alias') is not null
    on conflict (product_id, normalized_alias) do nothing;
  end if;

  if p_product ? 'barcodes' then
    if exists (
      select 1 from jsonb_array_elements(p_product -> 'barcodes') x
      join public.product_barcodes b on b.org_id = p_org and b.code = btrim(x ->> 'code') and b.product_id <> v_id
    ) then
      raise exception 'A barcode is already assigned to another product' using errcode = '23505';
    end if;
    delete from public.product_barcodes b where b.product_id = v_id
      and b.code not in (select btrim(x ->> 'code') from jsonb_array_elements(p_product -> 'barcodes') x);
    insert into public.product_barcodes (org_id, product_id, unit_id, code, symbology)
    select p_org, v_id,
           (select u.id from public.product_units u where u.product_id = v_id and u.code = x ->> 'unit_code'),
           btrim(x ->> 'code'), coalesce(nullif(x ->> 'symbology', ''), 'other')
    from jsonb_array_elements(p_product -> 'barcodes') x
    on conflict (org_id, code) do nothing;
  end if;

  select version into v_version from public.products where id = v_id;
  return jsonb_build_object('id', v_id, 'version', v_version,
    'sku', (select sku from public.products where id = v_id));
end;
$$;

-- ---------------------------------------------------------------- prices
-- Setting a price closes the current open price for the same unit/branch and starts a new one.
create or replace function public.set_product_price(
  p_org uuid,
  p_product_id uuid,
  p_unit_code text,
  p_amount numeric,
  p_branch_id uuid default null,
  p_valid_from timestamptz default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_unit public.product_units;
  v_from timestamptz := coalesce(p_valid_from, now());
  v_id uuid;
begin
  perform private.require_permission(p_org, 'catalog.manage', 'You do not have permission to change prices');
  if p_amount is null or p_amount < 0 or p_amount <> round(p_amount, 2) then
    raise exception 'Enter a price of 0 or more with at most 2 decimals' using errcode = '22023';
  end if;
  select * into v_unit from public.product_units u
  where u.org_id = p_org and u.product_id = p_product_id and u.code = p_unit_code and u.is_active;
  if v_unit.id is null then
    raise exception 'Unknown unit for this product' using errcode = '22023';
  end if;
  if not v_unit.sellable then
    raise exception 'Unit "%" is not sellable, so it has no selling price', v_unit.label using errcode = '22023';
  end if;
  if p_branch_id is not null and not exists (select 1 from public.branches b where b.org_id = p_org and b.id = p_branch_id) then
    raise exception 'Unknown branch' using errcode = '22023';
  end if;
  if exists (select 1 from public.product_prices pp where pp.unit_id = v_unit.id
             and pp.branch_id is not distinct from p_branch_id and pp.valid_from >= v_from) then
    raise exception 'A newer price already exists for this unit' using errcode = '22023';
  end if;

  update public.product_prices pp set valid_to = v_from
  where pp.unit_id = v_unit.id and pp.branch_id is not distinct from p_branch_id and pp.valid_to is null;

  insert into public.product_prices (org_id, product_id, unit_id, branch_id, amount, valid_from, created_by)
  values (p_org, p_product_id, v_unit.id, p_branch_id, p_amount, v_from, auth.uid())
  returning id into v_id;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------- ranked search
-- Tiers: 1 exact barcode/SKU, 2 exact name/alias, 3 name/alias prefix, 4 every word matches
-- (name, generic, strength, form, SKU, manufacturer, aliases), 5 typo-tolerant similarity.
-- A number in the query that does not match the product's strength is flagged and ranked last,
-- so "napa 500" never quietly returns a 650 mg product above the right one.
create or replace function public.search_products(
  p_org uuid,
  p_query text,
  p_mode text default 'catalog',
  p_limit integer default 15,
  p_category_id uuid default null,
  p_manufacturer_id uuid default null,
  p_include_inactive boolean default false
)
returns table (
  id uuid, sku text, name text, generic_name text, strength text, dosage_form text, variant text,
  manufacturer text, category text, base_unit text, rx_class text, is_active boolean,
  tier integer, score real, strength_mismatch boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_raw text := btrim(coalesce(p_query, ''));
  v_q text := private.normalize_text(p_query);
  v_tokens text[];
  v_numbers text[];
  v_limit integer := least(greatest(coalesce(p_limit, 15), 1), 50);
begin
  perform private.require_permission(p_org, 'catalog.view', 'You do not have permission to search the catalog');
  if p_mode not in ('catalog', 'pos', 'stock_in') then
    raise exception 'Unknown search mode' using errcode = '22023';
  end if;
  if v_q is null then
    return;
  end if;
  v_tokens := regexp_split_to_array(v_q, ' ');
  select coalesce(array_agg(t), '{}') into v_numbers from unnest(v_tokens) t where t ~ '^\d+(\.\d+)?$';

  return query
  with cand as (
    select p.*, c.name as manufacturer_name, cat.name as category_name,
           p.search_text || ' ' || coalesce(c.normalized_name, '') || ' ' ||
             coalesce((select string_agg(a.normalized_alias, ' ') from public.product_aliases a where a.product_id = p.id), '')
             as haystack
    from public.products p
    left join public.companies c on c.id = p.manufacturer_id
    left join public.categories cat on cat.id = p.category_id
    where p.org_id = p_org
      and (p.is_active or (coalesce(p_include_inactive, false) and p_mode = 'catalog'))
      and (p_category_id is null or p.category_id = p_category_id)
      and (p_manufacturer_id is null or p.manufacturer_id = p_manufacturer_id)
  ),
  ranked as (
    select cand.*,
      case
        when lower(cand.sku) = lower(v_raw)
          or exists (select 1 from public.product_barcodes b where b.org_id = p_org and b.product_id = cand.id and b.code = v_raw)
          then 1
        when cand.normalized_name = v_q
          or exists (select 1 from public.product_aliases a where a.product_id = cand.id and a.normalized_alias = v_q)
          then 2
        when cand.normalized_name like v_q || '%'
          or exists (select 1 from public.product_aliases a where a.product_id = cand.id and a.normalized_alias like v_q || '%')
          then 3
        when (select bool_and(strpos(cand.haystack, t) > 0) from unnest(v_tokens) t)
          then 4
        when length(v_q) >= 3 and extensions.word_similarity(v_q, cand.haystack) >= 0.4
          then 5
        else null
      end as r_tier,
      extensions.word_similarity(v_q, cand.haystack) as r_score,
      (cardinality(v_numbers) > 0 and not exists (
        select 1 from unnest(v_numbers) n
        where coalesce(private.normalize_text(cand.strength), '') ~ ('(^|[^0-9.])' || replace(n, '.', '\.') || '([^0-9.]|$)')
      )) as r_mismatch
    from cand
  )
  select r.id, r.sku, r.name, r.generic_name, r.strength, r.dosage_form, r.variant,
         r.manufacturer_name, r.category_name, r.base_unit, r.rx_class, r.is_active,
         r.r_tier, r.r_score, r.r_mismatch
  from ranked r
  where r.r_tier is not null
  order by r.r_mismatch, r.r_tier, r.r_score desc, r.is_active desc, r.normalized_name, r.id
  limit v_limit;
end;
$$;

-- ---------------------------------------------------------------- grants
revoke all on function private.require_permission(uuid, text, text) from public;
revoke all on function private.stale(text) from public;
revoke all on function private.validate_attributes(uuid, jsonb) from public;

revoke execute on function public.save_company(uuid, uuid, text, text[], text, text, text, boolean, integer) from public, anon;
revoke execute on function public.save_supplier(uuid, uuid, text, text, text, integer, integer, text, text, integer) from public, anon;
revoke execute on function public.save_category(uuid, uuid, text, uuid, integer, boolean, integer) from public, anon;
revoke execute on function public.save_attribute_definition(uuid, uuid, text, text, text, jsonb, boolean, integer) from public, anon;
revoke execute on function public.find_product_duplicates(uuid, text, uuid, text, text, uuid) from public, anon;
revoke execute on function public.save_product(uuid, uuid, jsonb, integer, boolean) from public, anon;
revoke execute on function public.set_product_price(uuid, uuid, text, numeric, uuid, timestamptz) from public, anon;
revoke execute on function public.search_products(uuid, text, text, integer, uuid, uuid, boolean) from public, anon;

grant execute on function public.save_company(uuid, uuid, text, text[], text, text, text, boolean, integer) to authenticated;
grant execute on function public.save_supplier(uuid, uuid, text, text, text, integer, integer, text, text, integer) to authenticated;
grant execute on function public.save_category(uuid, uuid, text, uuid, integer, boolean, integer) to authenticated;
grant execute on function public.save_attribute_definition(uuid, uuid, text, text, text, jsonb, boolean, integer) to authenticated;
grant execute on function public.find_product_duplicates(uuid, text, uuid, text, text, uuid) to authenticated;
grant execute on function public.save_product(uuid, uuid, jsonb, integer, boolean) to authenticated;
grant execute on function public.set_product_price(uuid, uuid, text, numeric, uuid, timestamptz) to authenticated;
grant execute on function public.search_products(uuid, text, text, integer, uuid, uuid, boolean) to authenticated;
