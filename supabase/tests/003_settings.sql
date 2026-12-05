-- Phase 2 gate: settings registry, overrides, module switches (SMS/barcode stay OFF and guarded).
begin;

create or replace function pg_temp.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claim.sub', p_user::text, true);
end $$;
create or replace function pg_temp.reset_actor() returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claim.sub', '', true);
end $$;
create or replace function pg_temp.expect_error(p_sql text, p_label text) returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    raise notice 'ok  - % (rejected: %)', p_label, sqlerrm;
    return;
  end;
  raise exception 'FAIL - % : statement unexpectedly succeeded', p_label;
end $$;
create or replace function pg_temp.ok(p_cond boolean, p_label text) returns void language plpgsql as $$
begin
  if p_cond is distinct from true then
    raise exception 'FAIL - %', p_label;
  end if;
  raise notice 'ok  - %', p_label;
end $$;

insert into auth.users (id, email) values
  ('00000000-0000-4000-d000-00000000000a', 'owner.s@example.test'),
  ('00000000-0000-4000-d000-00000000000b', 'other.s@example.test');
create temp table ctx (k text primary key, v uuid) on commit drop;
grant all on ctx to authenticated;
create or replace function pg_temp.v(p_k text) returns uuid language sql as $$ select v from ctx where k = p_k $$;

select pg_temp.act_as('00000000-0000-4000-d000-00000000000a');
insert into ctx values ('org', public.create_organization('Settings Pharmacy'));
insert into ctx values ('branch', (select id from public.branches where org_id = pg_temp.v('org') limit 1));
select public.invite_member(pg_temp.v('org'), 'cashier.s@example.test', 'cashier');
select public.invite_member(pg_temp.v('org'), 'manager.s@example.test', 'manager');
select pg_temp.act_as('00000000-0000-4000-d000-00000000000b');
insert into ctx values ('org_b', public.create_organization('Other Pharmacy'));
select pg_temp.reset_actor();
insert into auth.users (id, email) values
  ('00000000-0000-4000-d000-00000000000c', 'cashier.s@example.test'),
  ('00000000-0000-4000-d000-00000000000d', 'manager.s@example.test');

-- 1. Defaults and module guards
select pg_temp.act_as('00000000-0000-4000-d000-00000000000a');
select pg_temp.ok((public.get_workspace_settings(pg_temp.v('org')) #>> '{effective,appearance.theme_default}') = 'light', 'theme defaults to light');
select pg_temp.ok((public.get_workspace_settings(pg_temp.v('org')) #>> '{modules,sms_receipt,enabled}')::boolean = false, 'SMS receipts OFF by default');
select pg_temp.ok((public.get_workspace_settings(pg_temp.v('org')) #>> '{modules,barcode,enabled}')::boolean = false, 'barcode OFF by default');
select pg_temp.ok((public.get_workspace_settings(pg_temp.v('org')) #>> '{modules,thermal_print,enabled}')::boolean = false, 'thermal print OFF by default');
select pg_temp.ok((public.get_workspace_settings(pg_temp.v('org')) #>> '{modules,payment_terminal,enabled}')::boolean = false, 'card terminal OFF by default');
select pg_temp.expect_error(format($q$select public.set_module_enabled(%L, 'sms_receipt', true)$q$, pg_temp.v('org')),
  'SMS cannot be turned on without a tested provider');
select pg_temp.expect_error(format($q$select public.set_module_enabled(%L, 'barcode', true)$q$, pg_temp.v('org')),
  'barcode cannot be turned on without setup');
select pg_temp.expect_error(format($q$select public.set_module_enabled(%L, 'audit', false)$q$, pg_temp.v('org')),
  'audit log cannot be turned off');
select pg_temp.expect_error(format($q$select public.set_module_enabled(%L, 'ecommerce', true)$q$, pg_temp.v('org')),
  'later-phase module cannot be enabled');
select pg_temp.expect_error(format($q$select public.set_module_enabled(%L, 'not_a_module', true)$q$, pg_temp.v('org')),
  'unknown module is rejected');
select pg_temp.ok((public.set_module_enabled(pg_temp.v('org'), 'customer_due', true) ->> 'enabled')::boolean, 'optional core module can be turned on');
select pg_temp.expect_error(format($q$select public.set_module_enabled(%L, 'customer_due', false, 99)$q$, pg_temp.v('org')),
  'stale module version is rejected');
select public.set_module_enabled(pg_temp.v('org'), 'prescription_attachments', true);
select pg_temp.ok(not (public.set_module_enabled(pg_temp.v('org'), 'qr_receipt', false) ->> 'enabled')::boolean, 'module turned off');
select pg_temp.reset_actor();
insert into public.module_readiness (org_id, module_key, status) values (pg_temp.v('org'), 'barcode', 'ready');
select pg_temp.act_as('00000000-0000-4000-d000-00000000000a');
select pg_temp.ok((public.set_module_enabled(pg_temp.v('org'), 'barcode', true) ->> 'enabled')::boolean,
  'barcode can be turned on once the Integration Hub marks it ready');
select pg_temp.ok((select count(*) from public.module_settings where org_id = pg_temp.v('org')) = 4, 'module choices persist');

-- 2. Typed settings: unknown keys and bad values are rejected
select pg_temp.expect_error(format($q$select public.configure_setting(%L, 'made.up_key', '1')$q$, pg_temp.v('org')), 'unknown setting key rejected');
select pg_temp.expect_error(format($q$select public.configure_setting(%L, 'appearance.theme_default', '"purple"')$q$, pg_temp.v('org')), 'invalid choice rejected');
select pg_temp.expect_error(format($q$select public.configure_setting(%L, 'sales.max_discount_pct', '150')$q$, pg_temp.v('org')), 'out-of-range number rejected');
select pg_temp.expect_error(format($q$select public.configure_setting(%L, 'inventory.expiry_warning_days', '30.5')$q$, pg_temp.v('org')), 'fraction for whole-number setting rejected');
select pg_temp.expect_error(format($q$select public.configure_setting(%L, 'pages.hidden', '["studio"]')$q$, pg_temp.v('org')), 'Studio cannot be hidden');
select pg_temp.expect_error(format($q$select public.configure_setting(%L, 'appearance.theme_default', '"dark"', %L)$q$, pg_temp.v('org'), pg_temp.v('branch')),
  'theme cannot differ by branch');
select public.configure_setting(pg_temp.v('org'), 'appearance.theme_default', '"dark"');
select public.configure_setting(pg_temp.v('org'), 'pages.hidden', '["reports"]');
select pg_temp.ok((public.get_workspace_settings(pg_temp.v('org')) #>> '{effective,appearance.theme_default}') = 'dark', 'business theme saved');

-- 3. Most restrictive wins for limits; branch and role overrides
select public.configure_setting(pg_temp.v('org'), 'sales.max_discount_pct', '10');
select public.configure_setting(pg_temp.v('org'), 'sales.max_discount_pct', '5', null, 'cashier');
select public.configure_setting(pg_temp.v('org'), 'sales.max_discount_pct', '15', pg_temp.v('branch'));
select public.configure_setting(pg_temp.v('org'), 'inventory.expiry_warning_days', '120', pg_temp.v('branch'));
select public.configure_setting(pg_temp.v('org'), 'pages.hidden', '["finance"]', null, 'cashier');
select pg_temp.ok((public.get_workspace_settings(pg_temp.v('org'), pg_temp.v('branch')) #>> '{effective,sales.max_discount_pct}')::numeric = 10,
  'branch cannot raise the business discount limit (lowest wins)');
select pg_temp.ok((public.get_workspace_settings(pg_temp.v('org'), pg_temp.v('branch')) #>> '{effective,inventory.expiry_warning_days}')::int = 120,
  'branch can warn earlier about expiry (highest wins)');
select pg_temp.ok((select count(*) from public.audit_logs where org_id = pg_temp.v('org') and entity_type = 'settings') >= 5, 'setting changes are audited');
select pg_temp.ok((public.configure_setting(pg_temp.v('org'), 'sales.max_discount_pct', '10') ->> 'unchanged')::boolean, 'saving an unchanged value is a no-op');
select pg_temp.expect_error(format($q$select public.configure_setting(%L, 'sales.max_discount_pct', '8', null, null, 99)$q$, pg_temp.v('org')),
  'stale setting version is rejected');

select pg_temp.act_as('00000000-0000-4000-d000-00000000000c');
select pg_temp.ok((public.get_workspace_settings(pg_temp.v('org')) #>> '{effective,sales.max_discount_pct}')::numeric = 5, 'cashier gets the lower role limit');
select pg_temp.ok((public.get_workspace_settings(pg_temp.v('org')) -> 'effective' -> 'pages.hidden') @> '["reports","finance"]', 'hidden pages combine business and role');
select pg_temp.ok((public.get_workspace_settings(pg_temp.v('org')) #>> '{effective,appearance.theme_default}') = 'dark', 'cashier sees the business theme');
select pg_temp.expect_error(format($q$select public.configure_setting(%L, 'sales.max_discount_pct', '50', null, 'cashier')$q$, pg_temp.v('org')),
  'cashier cannot raise their own limit');
select pg_temp.expect_error(format($q$select public.set_module_enabled(%L, 'customer_due', false)$q$, pg_temp.v('org')),
  'cashier cannot switch modules');
select pg_temp.expect_error($q$update public.settings set value = '100'$q$, 'no direct writes to settings');

select pg_temp.act_as('00000000-0000-4000-d000-00000000000d');
select pg_temp.ok((public.configure_setting(pg_temp.v('org'), 'sales.max_discount_pct', '4', null, 'cashier') ->> 'value')::numeric = 4,
  'manager can set limits for a lower role');
select pg_temp.expect_error(format($q$select public.configure_setting(%L, 'sales.max_discount_pct', '50', null, 'owner')$q$, pg_temp.v('org')),
  'manager cannot set limits for the owner role');
select pg_temp.expect_error(format($q$select public.set_module_enabled(%L, 'customer_due', false)$q$, pg_temp.v('org')),
  'manager without studio.modules.manage cannot switch modules');

-- 4. Clearing an override falls back
select pg_temp.act_as('00000000-0000-4000-d000-00000000000a');
select public.configure_setting(pg_temp.v('org'), 'inventory.expiry_warning_days', null, pg_temp.v('branch'));
select pg_temp.ok((public.get_workspace_settings(pg_temp.v('org'), pg_temp.v('branch')) #>> '{effective,inventory.expiry_warning_days}')::int = 90,
  'cleared branch override falls back to the default');
select pg_temp.expect_error(format($q$select public.configure_setting(%L, 'sales.max_discount_pct', null)$q$, pg_temp.v('org')),
  'business-wide value cannot be cleared');

-- 4b. Catalog rule: require a manufacturer for medicines
select pg_temp.ok((public.save_product(pg_temp.v('org'), null, '{"name":"No Maker Syrup","units":[{"code":"bottle","label":"Bottle","multiplier":1}]}') ->> 'id') is not null,
  'medicine without manufacturer allowed by default');
select public.configure_setting(pg_temp.v('org'), 'catalog.require_manufacturer', 'true');
select pg_temp.expect_error(format($q$select public.save_product(%L, null, '{"name":"No Maker Tablet","units":[{"code":"tab","label":"Tablet","multiplier":1}]}')$q$, pg_temp.v('org')),
  'medicine without manufacturer rejected once required');
select pg_temp.ok((public.save_product(pg_temp.v('org'), null, '{"name":"Cotton Roll","product_type":"device","expiry_required":false,"units":[{"code":"piece","label":"Piece","multiplier":1}]}') ->> 'id') is not null,
  'non-medicine items do not need a manufacturer');

-- 5. Tenant isolation
select pg_temp.act_as('00000000-0000-4000-d000-00000000000b');
select pg_temp.expect_error(format($q$select public.get_workspace_settings(%L)$q$, pg_temp.v('org')), 'other organization cannot read settings');
select pg_temp.expect_error(format($q$select public.configure_setting(%L, 'sales.max_discount_pct', '90')$q$, pg_temp.v('org')),
  'other organization cannot change settings');
select pg_temp.ok((select count(*) from public.settings) = 0, 'other organization sees no setting rows');
select pg_temp.ok((public.get_workspace_settings(pg_temp.v('org_b')) #>> '{modules,barcode,enabled}')::boolean = false,
  'readiness in one organization does not enable another');

rollback;
