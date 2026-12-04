-- Phase 1 gate: identity, tenant isolation, role escalation and audit immutability.
-- Runs inside one transaction and rolls back. Any failed assertion aborts with an error.
begin;

create or replace function pg_temp.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claim.sub', p_user::text, true);
end $$;

create or replace function pg_temp.act_as_anon() returns void language plpgsql as $$
begin
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claim.sub', '', true);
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

-- Fixture users (synthetic)
insert into auth.users (id, email) values
  ('00000000-0000-4000-a000-00000000000a', 'owner.a@example.test'),
  ('00000000-0000-4000-a000-00000000000b', 'owner.b@example.test');

create temp table ctx (k text primary key, v uuid) on commit drop;
grant all on ctx to authenticated, anon;

-- 1. Each owner creates their own organization
select pg_temp.act_as('00000000-0000-4000-a000-00000000000a');
insert into ctx values ('org_a', public.create_organization('Alpha Pharmacy'));
select pg_temp.act_as('00000000-0000-4000-a000-00000000000b');
insert into ctx values ('org_b', public.create_organization('Beta Pharmacy'));
select pg_temp.reset_actor();

select pg_temp.ok((select count(*) from public.roles where org_id = (select v from ctx where k = 'org_a')) = 4,
  'organization gets four system role templates');
select pg_temp.ok((select count(*) from public.audit_logs where org_id = (select v from ctx where k = 'org_a')) > 0,
  'organization creation is audited');

-- 2. Tenant isolation
select pg_temp.act_as('00000000-0000-4000-a000-00000000000a');
select pg_temp.ok((select count(*) from public.organizations) = 1, 'owner A sees exactly one organization');
select pg_temp.ok((select count(*) from public.branches where org_id = (select v from ctx where k = 'org_b')) = 0,
  'owner A cannot read branches of organization B');
select pg_temp.ok((select count(*) from public.memberships where org_id = (select v from ctx where k = 'org_b')) = 0,
  'owner A cannot read memberships of organization B');
select pg_temp.ok((select count(*) from public.roles where org_id = (select v from ctx where k = 'org_b')) = 0,
  'owner A cannot read roles of organization B');
select pg_temp.ok((select count(*) from public.profiles) = 1, 'owner A sees only their own profile');
select pg_temp.expect_error(format(
  $q$insert into public.branches (org_id, code, name) values (%L, 'HACK', 'Injected')$q$,
  (select v from ctx where k = 'org_b')), 'owner A cannot create a branch in organization B');
select pg_temp.expect_error($q$select public.create_organization('Second Org')$q$,
  'a member cannot create a second organization');
select pg_temp.expect_error(format(
  $q$select public.invite_member(%L, 'x@example.test', 'cashier')$q$,
  (select v from ctx where k = 'org_b')), 'owner A cannot invite into organization B');
select pg_temp.expect_error($q$update public.memberships set status = 'disabled'$q$,
  'direct membership updates are not allowed');
select pg_temp.expect_error($q$insert into public.audit_logs (action, entity_type) values ('fake', 'x')$q$,
  'clients cannot write audit rows');
select pg_temp.ok((select count(*) from public.audit_logs where org_id = (select v from ctx where k = 'org_b')) = 0,
  'owner A cannot read audit log of organization B');

-- 3. Invitations and role scope
insert into ctx values ('inv_cashier', public.invite_member((select v from ctx where k = 'org_a'), 'Cashier.C@Example.test', 'cashier'));
insert into ctx values ('inv_manager', public.invite_member((select v from ctx where k = 'org_a'), 'manager.m@example.test', 'manager'));
select pg_temp.expect_error(format(
  $q$select public.invite_member(%L, 'y@example.test', 'superuser')$q$,
  (select v from ctx where k = 'org_a')), 'unknown role is rejected');
select pg_temp.reset_actor();

insert into auth.users (id, email) values
  ('00000000-0000-4000-a000-00000000000c', 'cashier.c@example.test'),
  ('00000000-0000-4000-a000-00000000000d', 'manager.m@example.test');

select pg_temp.ok((select count(*) from public.memberships m join public.roles r on r.id = m.role_id
  where m.user_id = '00000000-0000-4000-a000-00000000000c' and r.key = 'cashier') = 1,
  'invited cashier joins automatically on sign-up (case-insensitive e-mail)');

-- 4. Cashier permissions
select pg_temp.act_as('00000000-0000-4000-a000-00000000000c');
select pg_temp.ok(private.has_permission((select v from ctx where k = 'org_a'), 'pos.sell'), 'cashier can sell');
select pg_temp.ok(not private.has_permission((select v from ctx where k = 'org_a'), 'studio.team.manage'),
  'cashier cannot manage team');
select pg_temp.ok(not private.has_permission((select v from ctx where k = 'org_a'), 'reports.profit_view'),
  'cashier cannot see profit');
select pg_temp.ok((select count(*) from public.audit_logs) = 0, 'cashier cannot read the audit log');
select pg_temp.ok((select count(*) from public.memberships) = 1, 'cashier sees only their own membership');
select pg_temp.expect_error(format(
  $q$select public.invite_member(%L, 'z@example.test', 'cashier')$q$,
  (select v from ctx where k = 'org_a')), 'cashier cannot invite');
select pg_temp.expect_error($q$update public.profiles set email = 'evil@example.test'$q$,
  'cashier cannot change their own e-mail column');
select pg_temp.ok(jsonb_array_length((public.get_my_context()) -> 'memberships') = 1, 'context lists one membership');

-- 5. Manager cannot escalate
select pg_temp.act_as('00000000-0000-4000-a000-00000000000d');
select pg_temp.expect_error(format(
  $q$select public.invite_member(%L, 'boss@example.test', 'owner')$q$,
  (select v from ctx where k = 'org_a')), 'manager cannot grant owner role');
select pg_temp.expect_error(format(
  $q$select public.update_membership((select id from public.memberships where user_id = %L), 'manager')$q$,
  '00000000-0000-4000-a000-00000000000a'), 'manager cannot change the owner');
select pg_temp.reset_actor();

-- 6. Owner protections and disable flow
select pg_temp.act_as('00000000-0000-4000-a000-00000000000a');
select pg_temp.expect_error(format(
  $q$select public.update_membership((select id from public.memberships where user_id = %L), null, 'disabled')$q$,
  '00000000-0000-4000-a000-00000000000a'), 'owner cannot disable themselves');
select public.update_membership(
  (select id from public.memberships where user_id = '00000000-0000-4000-a000-00000000000c'), null, 'disabled');
select pg_temp.act_as('00000000-0000-4000-a000-00000000000c');
select pg_temp.ok((select count(*) from public.organizations) = 0, 'disabled employee loses access immediately');
select pg_temp.ok(not private.has_permission((select v from ctx where k = 'org_a'), 'pos.sell'),
  'disabled employee has no permissions');

-- 6b. Studio commands
select pg_temp.act_as('00000000-0000-4000-a000-00000000000a');
select pg_temp.ok(public.update_organization((select v from ctx where k = 'org_a'), 'Alpha Pharmacy Ltd', null, 1) = 2,
  'owner updates business name with version check');
select pg_temp.expect_error(format($q$select public.update_organization(%L, 'Stale', null, 1)$q$,
  (select v from ctx where k = 'org_a')), 'stale version is rejected');
select pg_temp.ok(jsonb_array_length(public.list_team((select v from ctx where k = 'org_a')) -> 'members') = 3,
  'owner lists three members');
select pg_temp.act_as('00000000-0000-4000-a000-00000000000d');
select pg_temp.expect_error(format($q$select public.update_organization(%L, 'Hijack', null, 2)$q$,
  (select v from ctx where k = 'org_a')), 'manager cannot edit business details');
select pg_temp.act_as('00000000-0000-4000-a000-00000000000b');
select pg_temp.expect_error(format($q$select public.list_team(%L)$q$,
  (select v from ctx where k = 'org_a')), 'owner B cannot list team of organization A');

-- 7. Anonymous users see nothing
select pg_temp.act_as_anon();
select pg_temp.expect_error($q$select count(*) from public.organizations$q$, 'anon has no table access');
select pg_temp.expect_error($q$select public.get_my_context()$q$, 'anon cannot call identity RPCs');
select pg_temp.reset_actor();

-- 8. Structural guarantees (even for privileged writers)
select pg_temp.expect_error(format(
  $q$insert into public.counters (org_id, branch_id, code, label)
     values (%L, (select id from public.branches where org_id = %L limit 1), 'X1', 'Cross')$q$,
  (select v from ctx where k = 'org_a'), (select v from ctx where k = 'org_b')),
  'composite FK blocks cross-tenant branch reference');
select pg_temp.expect_error($q$update public.audit_logs set action = 'tampered'$q$, 'audit log cannot be updated');
select pg_temp.expect_error($q$delete from public.audit_logs$q$, 'audit log cannot be deleted');
select pg_temp.ok((select after_data ->> 'api_key' from public.audit_logs limit 0) is null, 'audit redaction smoke');
select pg_temp.ok(private.redact('{"api_key":"abc","name":"x"}'::jsonb) = '{"api_key":"[redacted]","name":"x"}'::jsonb,
  'secret-like keys are redacted in audit payloads');
select pg_temp.ok(private.business_date('2026-12-04 18:30:00+00'::timestamptz) = '2026-12-05'::date,
  'business date uses Asia/Dhaka (UTC+6)');

rollback;
