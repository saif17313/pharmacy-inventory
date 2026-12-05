-- Phase 2 / migration 3: typed settings registry, module switches and page visibility (V4 §03).
-- "Dynamic" means the owner configures supported behaviour from a fixed registry; nobody can add
-- arbitrary keys or code. Resolution: fixed safeguard -> organization -> branch -> role.
-- For limits marked restrictive, the most restrictive value across levels wins.

-- ---------------------------------------------------------------- module registry (mirrors src/features/settings/modules.ts)
create table public.module_definitions (
  key text primary key check (key ~ '^[a-z][a-z_]+$'),
  name text not null,
  delivery text not null check (delivery in ('CORE', 'READY', 'LATER')),
  default_enabled boolean not null,
  mandatory boolean not null,
  phase integer not null,
  depends_on text[] not null default '{}',
  needs_setup boolean not null
);

insert into public.module_definitions (key, name, delivery, default_enabled, mandatory, phase, depends_on, needs_setup) values
  ('core_sales', 'Core sales', 'CORE', true, true, 4, '{stock}', false),
  ('stock', 'Stock consistency', 'CORE', true, true, 3, '{}', false),
  ('audit', 'Audit log', 'CORE', true, true, 1, '{}', false),
  ('expiry_rx_safeguards', 'Expiry and prescription safeguards', 'CORE', true, true, 3, '{stock}', false),
  ('qr_receipt', 'QR receipt verification', 'CORE', true, false, 5, '{core_sales}', false),
  ('discount_tracking', 'Discount quotas', 'CORE', true, false, 4, '{core_sales}', false),
  ('owner_alerts', 'Owner alerts and Action Center', 'CORE', true, false, 7, '{}', false),
  ('cash_closing', 'Cash shifts', 'CORE', true, false, 5, '{core_sales}', false),
  ('lost_sales', 'Lost sales', 'CORE', true, false, 7, '{}', false),
  ('customer_due', 'Customer due ledger', 'CORE', false, false, 5, '{core_sales}', false),
  ('reservations', 'Reservations', 'CORE', false, false, 5, '{stock}', false),
  ('delivery_record', 'Delivery record', 'CORE', false, false, 5, '{core_sales}', false),
  ('back_in_stock', 'Back-in-stock requests', 'CORE', false, false, 7, '{stock}', false),
  ('prescription_attachments', 'Prescription attachments', 'CORE', false, false, 5, '{expiry_rx_safeguards}', false),
  ('visual_shelf_map', 'Visual shelf map', 'READY', false, false, 7, '{stock}', true),
  ('sms_receipt', 'SMS receipts', 'READY', false, false, 6, '{core_sales}', true),
  ('barcode', 'Barcode scanning', 'READY', false, false, 6, '{}', true),
  ('thermal_print', 'Thermal printing', 'READY', false, false, 6, '{core_sales}', true),
  ('payment_terminal', 'Card terminal / gateway', 'READY', false, false, 6, '{core_sales}', true),
  ('customer_display', 'Customer display', 'READY', false, false, 6, '{core_sales}', true),
  ('ocr', 'Invoice OCR', 'READY', false, false, 6, '{stock}', true),
  ('ai_assistant', 'Owner AI assistant', 'READY', false, false, 6, '{}', true),
  ('voice_search', 'Bangla voice search', 'READY', false, false, 6, '{}', true),
  ('iot_monitoring', 'Temperature monitoring', 'LATER', false, false, 10, '{stock}', true),
  ('multi_branch_transfers', 'Branch transfers', 'LATER', false, false, 10, '{stock}', true),
  ('offline_sync', 'Offline operations', 'LATER', false, false, 10, '{}', true),
  ('ecommerce', 'Online orders', 'LATER', false, false, 10, '{core_sales}', true);

create table public.module_settings (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete restrict,
  module_key text not null references public.module_definitions (key) on delete restrict,
  enabled boolean not null,
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  unique (org_id, id),
  unique (org_id, module_key)
);
create trigger module_settings_touch before update on public.module_settings
  for each row execute function private.touch_row();

-- Integration readiness is recorded by the Integration Hub (Phase 6). Until a provider passes a
-- test there, modules that need setup (SMS, barcode, thermal print, card terminal...) cannot be enabled.
create table public.module_readiness (
  org_id uuid not null references public.organizations (id) on delete restrict,
  module_key text not null references public.module_definitions (key) on delete restrict,
  status text not null check (status in ('missing', 'test_mode', 'ready')),
  checked_at timestamptz not null default now(),
  primary key (org_id, module_key)
);

-- ---------------------------------------------------------------- settings registry
create table public.setting_definitions (
  key text primary key check (key ~ '^[a-z]+(\.[a-z_]+)+$'),
  area text not null,
  label text not null,
  description text not null,
  data_type text not null check (data_type in ('boolean', 'integer', 'number', 'select', 'string_list')),
  default_value jsonb not null,
  min_value numeric,
  max_value numeric,
  options jsonb not null default '[]'::jsonb,
  allow_branch boolean not null default false,
  allow_role boolean not null default false,
  -- 'min': the lowest value across levels wins (limits); 'max': the highest wins (thresholds).
  restrictive text check (restrictive in ('min', 'max')),
  permission text not null references public.permissions (key)
);

insert into public.setting_definitions
  (key, area, label, description, data_type, default_value, min_value, max_value, options, allow_branch, allow_role, restrictive, permission) values
  ('appearance.theme_default', 'appearance', 'Default theme', 'Theme for employees who have not chosen their own.',
    'select', '"light"', null, null, '["light","dark","system"]', false, false, null, 'studio.appearance.manage'),
  ('appearance.locale_default', 'appearance', 'Default language', 'Language for new employees.',
    'select', '"en"', null, null, '["en","bn"]', false, false, null, 'studio.appearance.manage'),
  ('pages.hidden', 'appearance', 'Hidden pages', 'Pages removed from navigation for everyone in the pharmacy.',
    'string_list', '[]', null, null, '["catalog","inventory","purchases","finance","alerts","reports"]', false, true, null, 'studio.appearance.manage'),
  ('inventory.expiry_warning_days', 'inventory', 'Expiry warning', 'Warn this many days before a lot expires.',
    'integer', '90', 0, 365, '[]', true, false, 'max', 'studio.policies.manage'),
  ('inventory.low_stock_default', 'inventory', 'Low-stock level', 'Default reorder level in base units when a product has none.',
    'integer', '10', 0, 100000, '[]', true, false, null, 'studio.policies.manage'),
  ('sales.default_discount_pct', 'sales', 'Default discount', 'Discount applied to eligible items unless changed at the counter.',
    'number', '0', 0, 100, '[]', true, false, 'min', 'studio.policies.manage'),
  ('sales.max_discount_pct', 'sales', 'Maximum discount without approval', 'Above this an approver is needed. The lowest limit across business, branch and role applies.',
    'number', '10', 0, 100, '[]', true, true, 'min', 'studio.policies.manage'),
  ('sales.special_discount_daily_count', 'sales', 'Special discounts per employee per day', 'How many special discounts one employee may give in a business day.',
    'integer', '5', 0, 1000, '[]', true, true, 'min', 'studio.policies.manage'),
  ('catalog.require_manufacturer', 'catalog', 'Require manufacturer', 'New medicines must have a manufacturer.',
    'boolean', 'false', null, null, '[]', false, false, null, 'catalog.manage');

create table public.settings (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete restrict,
  key text not null references public.setting_definitions (key) on delete restrict,
  branch_id uuid,
  role_id uuid,
  value jsonb not null,
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  unique (org_id, id),
  foreign key (org_id, branch_id) references public.branches (org_id, id) on delete restrict,
  check (branch_id is null or role_id is null)
);
create unique index settings_scope_uq on public.settings (
  org_id, key,
  coalesce(branch_id, '00000000-0000-0000-0000-000000000000'::uuid),
  coalesce(role_id, '00000000-0000-0000-0000-000000000000'::uuid)
);
create trigger settings_touch before update on public.settings
  for each row execute function private.touch_row();

-- Role overrides must point at a role of the same organization.
create or replace function private.settings_role_check()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.role_id is not null and not exists (select 1 from public.roles r where r.id = new.role_id and r.org_id = new.org_id) then
    raise exception 'Unknown role' using errcode = '23503';
  end if;
  return new;
end;
$$;
create trigger settings_role_check before insert or update on public.settings
  for each row execute function private.settings_role_check();

-- ---------------------------------------------------------------- validation and resolution
create or replace function private.validate_setting(p_def public.setting_definitions, p_value jsonb)
returns void
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_num numeric;
begin
  case p_def.data_type
    when 'boolean' then
      if jsonb_typeof(p_value) <> 'boolean' then
        raise exception '% must be on or off', p_def.label using errcode = '22023';
      end if;
    when 'integer', 'number' then
      if jsonb_typeof(p_value) <> 'number' then
        raise exception '% must be a number', p_def.label using errcode = '22023';
      end if;
      v_num := (p_value #>> '{}')::numeric;
      if p_def.data_type = 'integer' and v_num <> trunc(v_num) then
        raise exception '% must be a whole number', p_def.label using errcode = '22023';
      end if;
      if (p_def.min_value is not null and v_num < p_def.min_value) or (p_def.max_value is not null and v_num > p_def.max_value) then
        raise exception '% must be between % and %', p_def.label, p_def.min_value, p_def.max_value using errcode = '22023';
      end if;
    when 'select' then
      if jsonb_typeof(p_value) <> 'string' or not (p_def.options @> jsonb_build_array(p_value)) then
        raise exception '% does not allow that choice', p_def.label using errcode = '22023';
      end if;
    when 'string_list' then
      if jsonb_typeof(p_value) <> 'array'
         or exists (select 1 from jsonb_array_elements(p_value) e where not (p_def.options @> jsonb_build_array(e))) then
        raise exception '% contains a value that is not allowed', p_def.label using errcode = '22023';
      end if;
  end case;
end;
$$;

-- Effective value for one key, for a branch and role (either may be null).
create or replace function private.effective_setting(p_org uuid, p_key text, p_branch uuid, p_role uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_def public.setting_definitions;
  v_org jsonb;
  v_branch jsonb;
  v_role jsonb;
  v_value jsonb;
begin
  select * into v_def from public.setting_definitions where key = p_key;
  if v_def.key is null then
    raise exception 'Unknown setting %', p_key using errcode = '22023';
  end if;
  select value into v_org from public.settings s where s.org_id = p_org and s.key = p_key and s.branch_id is null and s.role_id is null;
  if v_def.allow_branch and p_branch is not null then
    select value into v_branch from public.settings s where s.org_id = p_org and s.key = p_key and s.branch_id = p_branch;
  end if;
  if v_def.allow_role and p_role is not null then
    select value into v_role from public.settings s where s.org_id = p_org and s.key = p_key and s.role_id = p_role;
  end if;
  v_value := coalesce(v_org, v_def.default_value);

  if v_def.restrictive = 'min' then
    select to_jsonb(min((x #>> '{}')::numeric)) into v_value from unnest(array[v_value, v_branch, v_role]) x where x is not null;
  elsif v_def.restrictive = 'max' then
    select to_jsonb(max((x #>> '{}')::numeric)) into v_value from unnest(array[v_value, v_branch, v_role]) x where x is not null;
  elsif v_def.data_type = 'string_list' then
    -- Lists combine: anything hidden at any level stays hidden.
    select coalesce(jsonb_agg(distinct e), '[]'::jsonb) into v_value
    from unnest(array[v_value, v_branch, v_role]) x, jsonb_array_elements(x) e where x is not null;
  else
    v_value := coalesce(v_role, v_branch, v_value);
  end if;
  return v_value;
end;
$$;

create or replace function private.module_enabled(p_org uuid, p_key text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_def public.module_definitions;
  v_stored boolean;
  v_dep text;
begin
  select * into v_def from public.module_definitions where key = p_key;
  if v_def.key is null then
    raise exception 'Unknown module %', p_key using errcode = '22023';
  end if;
  if v_def.mandatory then
    return true;
  end if;
  select enabled into v_stored from public.module_settings where org_id = p_org and module_key = p_key;
  if not coalesce(v_stored, v_def.default_enabled) then
    return false;
  end if;
  foreach v_dep in array v_def.depends_on loop
    if not private.module_enabled(p_org, v_dep) then
      return false;
    end if;
  end loop;
  return true;
end;
$$;

-- ---------------------------------------------------------------- commands
create or replace function public.set_module_enabled(p_org uuid, p_key text, p_enabled boolean, p_expected_version integer default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_def public.module_definitions;
  v_row public.module_settings;
  v_missing text;
begin
  perform private.require_permission(p_org, 'studio.modules.manage', 'You do not have permission to change modules');
  select * into v_def from public.module_definitions where key = p_key;
  if v_def.key is null then
    raise exception 'Unknown module' using errcode = '22023';
  end if;
  if v_def.mandatory then
    raise exception '% is a mandatory safeguard and cannot be turned off', v_def.name using errcode = '42501';
  end if;
  if p_enabled then
    if v_def.delivery = 'LATER' then
      raise exception '% is planned for a later phase and cannot be enabled yet', v_def.name using errcode = '22023';
    end if;
    select string_agg(d.name, ', ') into v_missing from unnest(v_def.depends_on) k join public.module_definitions d on d.key = k
    where not private.module_enabled(p_org, k);
    if v_missing is not null then
      raise exception 'Turn on % first', v_missing using errcode = '22023';
    end if;
    if v_def.needs_setup and not exists (
      select 1 from public.module_readiness r where r.org_id = p_org and r.module_key = p_key and r.status = 'ready'
    ) then
      raise exception '% needs setup and a successful test in the Integration Hub before it can be turned on', v_def.name
        using errcode = '22023';
    end if;
  else
    select string_agg(d.name, ', ') into v_missing from public.module_definitions d
    where p_key = any (d.depends_on) and not d.mandatory and private.module_enabled(p_org, d.key);
    if v_missing is not null then
      raise exception 'Turn off % first', v_missing using errcode = '22023';
    end if;
  end if;

  select * into v_row from public.module_settings where org_id = p_org and module_key = p_key;
  if v_row.id is null then
    insert into public.module_settings (org_id, module_key, enabled, updated_by)
    values (p_org, p_key, p_enabled, auth.uid()) returning * into v_row;
  else
    if p_expected_version is not null and v_row.version <> p_expected_version then
      perform private.stale('module');
    end if;
    update public.module_settings set enabled = p_enabled, updated_by = auth.uid() where id = v_row.id returning * into v_row;
  end if;
  return jsonb_build_object('enabled', private.module_enabled(p_org, p_key), 'version', v_row.version);
end;
$$;

-- Sets (or with p_value = null, clears) a setting at organization, branch or role level.
create or replace function public.configure_setting(
  p_org uuid,
  p_key text,
  p_value jsonb,
  p_branch_id uuid default null,
  p_role_key text default null,
  p_expected_version integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_def public.setting_definitions;
  v_role uuid;
  v_row public.settings;
begin
  select * into v_def from public.setting_definitions where key = p_key;
  if v_def.key is null then
    raise exception 'Unknown setting' using errcode = '22023';
  end if;
  perform private.require_permission(p_org, v_def.permission, 'You do not have permission to change this setting');
  if p_branch_id is not null and p_role_key is not null then
    raise exception 'Choose a branch or a role, not both' using errcode = '22023';
  end if;
  if p_branch_id is not null then
    if not v_def.allow_branch then
      raise exception '% cannot differ by branch', v_def.label using errcode = '22023';
    end if;
    if not exists (select 1 from public.branches b where b.org_id = p_org and b.id = p_branch_id) then
      raise exception 'Unknown branch' using errcode = '22023';
    end if;
  end if;
  if p_role_key is not null then
    if not v_def.allow_role then
      raise exception '% cannot differ by role', v_def.label using errcode = '22023';
    end if;
    select id into v_role from public.roles r where r.org_id = p_org and r.key = p_role_key;
    if v_role is null then
      raise exception 'Unknown role' using errcode = '22023';
    end if;
    -- No one sets limits for a role ranked above their own.
    if private.role_rank(v_role) < coalesce(private.my_rank(p_org), 1000) then
      raise exception 'You cannot change settings for a role above your own' using errcode = '42501';
    end if;
  end if;

  select * into v_row from public.settings s
  where s.org_id = p_org and s.key = p_key
    and s.branch_id is not distinct from p_branch_id and s.role_id is not distinct from v_role;
  if v_row.id is not null and p_expected_version is not null and v_row.version <> p_expected_version then
    perform private.stale('setting');
  end if;

  if p_value is null or jsonb_typeof(p_value) = 'null' then
    if p_branch_id is null and v_role is null then
      raise exception 'The business-wide value cannot be cleared; set it to the default instead' using errcode = '22023';
    end if;
    delete from public.settings where id = v_row.id;
    return jsonb_build_object('cleared', true);
  end if;

  perform private.validate_setting(v_def, p_value);
  -- Saving a form re-sends unchanged values: skip them so the audit log only shows real changes.
  if v_row.id is not null and v_row.value = p_value then
    return jsonb_build_object('id', v_row.id, 'version', v_row.version, 'value', v_row.value, 'unchanged', true);
  end if;
  if v_row.id is null then
    insert into public.settings (org_id, key, branch_id, role_id, value, updated_by)
    values (p_org, p_key, p_branch_id, v_role, p_value, auth.uid()) returning * into v_row;
  else
    update public.settings set value = p_value, updated_by = auth.uid() where id = v_row.id returning * into v_row;
  end if;
  return jsonb_build_object('id', v_row.id, 'version', v_row.version, 'value', v_row.value);
end;
$$;

-- Everything the client needs to render settings, modules and navigation for the caller.
create or replace function public.get_workspace_settings(p_org uuid, p_branch_id uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_membership public.memberships;
begin
  select * into v_membership from private.active_membership(p_org);
  if v_membership.id is null then
    raise exception 'You are not a member of this organization' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'effective', (
      select jsonb_object_agg(d.key, private.effective_setting(p_org, d.key, p_branch_id, v_membership.role_id))
      from public.setting_definitions d
    ),
    'modules', (
      select jsonb_object_agg(d.key, jsonb_build_object(
        'enabled', private.module_enabled(p_org, d.key),
        'stored', ms.enabled,
        'version', ms.version,
        'ready', coalesce(r.status = 'ready', false)
      ))
      from public.module_definitions d
      left join public.module_settings ms on ms.org_id = p_org and ms.module_key = d.key
      left join public.module_readiness r on r.org_id = p_org and r.module_key = d.key
    )
  );
end;
$$;

-- ---------------------------------------------------------------- RLS and grants
alter table public.module_definitions enable row level security;
alter table public.module_settings enable row level security;
alter table public.module_readiness enable row level security;
alter table public.setting_definitions enable row level security;
alter table public.settings enable row level security;

revoke all on public.module_definitions, public.module_settings, public.module_readiness,
  public.setting_definitions, public.settings from anon;
revoke insert, update, delete, truncate on public.module_definitions, public.module_settings, public.module_readiness,
  public.setting_definitions, public.settings from authenticated;
grant select on public.module_definitions, public.module_settings, public.module_readiness,
  public.setting_definitions, public.settings to authenticated;

create policy "authenticated read module registry" on public.module_definitions for select to authenticated using (true);
create policy "authenticated read setting registry" on public.setting_definitions for select to authenticated using (true);
create policy "members read module settings" on public.module_settings
  for select to authenticated using ((select private.is_member(org_id)));
create policy "members read module readiness" on public.module_readiness
  for select to authenticated using ((select private.is_member(org_id)));
create policy "members read settings" on public.settings
  for select to authenticated using ((select private.is_member(org_id)));

create trigger module_settings_audit after insert or update or delete on public.module_settings
  for each row execute function private.audit_row();
create trigger settings_audit after insert or update or delete on public.settings
  for each row execute function private.audit_row();

revoke all on function private.validate_setting(public.setting_definitions, jsonb) from public;
revoke all on function private.effective_setting(uuid, text, uuid, uuid) from public;
revoke all on function private.module_enabled(uuid, text) from public;
revoke execute on function public.set_module_enabled(uuid, text, boolean, integer) from public, anon;
revoke execute on function public.configure_setting(uuid, text, jsonb, uuid, text, integer) from public, anon;
revoke execute on function public.get_workspace_settings(uuid, uuid) from public, anon;
grant execute on function public.set_module_enabled(uuid, text, boolean, integer) to authenticated;
grant execute on function public.configure_setting(uuid, text, jsonb, uuid, text, integer) to authenticated;
grant execute on function public.get_workspace_settings(uuid, uuid) to authenticated;
