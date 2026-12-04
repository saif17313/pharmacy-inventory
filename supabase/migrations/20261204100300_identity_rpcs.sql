-- Phase 1 / migration 4: permission catalogue, role templates and identity commands.

insert into public.permissions (key, area, description, is_sensitive) values
  ('studio.access',              'studio',     'Open the Control Studio', false),
  ('studio.business.manage',     'studio',     'Edit organization, branches and counters', true),
  ('studio.team.view',           'studio',     'See employees, roles and invitations', false),
  ('studio.team.manage',         'studio',     'Invite, disable and change employee roles', true),
  ('studio.roles.manage',        'studio',     'Edit role permission templates', true),
  ('studio.modules.manage',      'studio',     'Turn optional modules on or off', true),
  ('studio.policies.manage',     'studio',     'Edit sales, inventory and finance policies', true),
  ('studio.appearance.manage',   'studio',     'Edit appearance, pages and dashboard widgets', false),
  ('studio.integrations.manage', 'studio',     'Configure integrations and devices', true),
  ('audit.view',                 'security',   'Read the audit log', true),
  ('catalog.view',               'catalog',    'View products, companies and categories', false),
  ('catalog.manage',             'catalog',    'Create and edit catalog records', false),
  ('inventory.view',             'inventory',  'View stock, lots and expiry', false),
  ('inventory.receive',          'inventory',  'Create and post purchase receipts', false),
  ('inventory.adjust_request',   'inventory',  'Request stock adjustments', false),
  ('inventory.adjust_approve',   'inventory',  'Approve stock adjustments and disposals', true),
  ('inventory.count',            'inventory',  'Perform physical stock counts', false),
  ('pos.sell',                   'pos',        'Sell at the point of sale', false),
  ('pos.hold',                   'pos',        'Hold and resume carts', false),
  ('pos.discount_special',       'pos',        'Use special discount quota', false),
  ('pos.discount_override',      'pos',        'Approve discounts beyond policy', true),
  ('sales.view_own',             'sales',      'View own sales', false),
  ('sales.view_all',             'sales',      'View all sales in assigned branches', false),
  ('sales.return_request',       'sales',      'Request customer returns', false),
  ('sales.return_approve',       'sales',      'Approve returns, refunds and voids', true),
  ('finance.view',               'finance',    'View finance summaries', true),
  ('finance.shift',              'finance',    'Open and close cash shifts', false),
  ('finance.expense_record',     'finance',    'Record expenses and withdrawals', false),
  ('finance.expense_approve',    'finance',    'Approve expenses and cash variances', true),
  ('reports.profit_view',        'reports',    'See gross profit and cost data', true),
  ('suppliers.manage',           'suppliers',  'Manage suppliers, dues and returns', false),
  ('customers.manage',           'customers',  'Manage customers, dues and reservations', false),
  ('rx.view',                    'rx',         'View prescription records', true),
  ('rx.verify',                  'rx',         'Verify prescriptions', true),
  ('alerts.view',                'alerts',     'See alerts and tasks', false),
  ('alerts.manage',              'alerts',     'Acknowledge, assign and resolve alerts', false)
on conflict (key) do update set area = excluded.area, description = excluded.description, is_sensitive = excluded.is_sensitive;

-- Creates the four system role templates for an organization.
create or replace function private.seed_role_templates(p_org uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid; v_manager uuid; v_pharmacist uuid; v_cashier uuid;
begin
  insert into public.roles (org_id, key, name, description, is_system, rank) values
    (p_org, 'owner', 'Owner', 'Full control of the pharmacy', true, 0)
    returning id into v_owner;
  insert into public.roles (org_id, key, name, description, is_system, rank) values
    (p_org, 'manager', 'Manager', 'Runs daily operations with delegated controls', true, 10)
    returning id into v_manager;
  insert into public.roles (org_id, key, name, description, is_system, rank) values
    (p_org, 'pharmacist', 'Pharmacist', 'Dispenses, receives stock and verifies prescriptions', true, 20)
    returning id into v_pharmacist;
  insert into public.roles (org_id, key, name, description, is_system, rank) values
    (p_org, 'cashier', 'Cashier', 'Sells and runs the cash counter', true, 30)
    returning id into v_cashier;

  insert into public.role_permissions (org_id, role_id, permission_key)
  select p_org, v_owner, key from public.permissions;

  insert into public.role_permissions (org_id, role_id, permission_key)
  select p_org, v_manager, key from public.permissions
  where key not in ('studio.business.manage', 'studio.roles.manage', 'studio.integrations.manage', 'studio.modules.manage');

  insert into public.role_permissions (org_id, role_id, permission_key)
  select p_org, v_pharmacist, unnest(array[
    'catalog.view', 'catalog.manage', 'inventory.view', 'inventory.receive', 'inventory.adjust_request',
    'inventory.count', 'pos.sell', 'pos.hold', 'pos.discount_special', 'sales.view_own',
    'sales.return_request', 'finance.shift', 'rx.view', 'rx.verify', 'alerts.view', 'customers.manage'
  ]);

  insert into public.role_permissions (org_id, role_id, permission_key)
  select p_org, v_cashier, unnest(array[
    'catalog.view', 'inventory.view', 'pos.sell', 'pos.hold', 'pos.discount_special',
    'sales.view_own', 'sales.return_request', 'finance.shift', 'alerts.view'
  ]);
end;
$$;

-- Onboarding: an authenticated user without any organization creates one and becomes owner.
create or replace function public.create_organization(
  p_name text,
  p_branch_name text default 'Main Branch',
  p_branch_code text default 'MAIN'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_org uuid;
  v_branch uuid;
  v_owner_role uuid;
begin
  if v_user is null then
    raise exception 'Sign in first' using errcode = '28000';
  end if;
  if exists (select 1 from public.memberships where user_id = v_user and status = 'active') then
    raise exception 'You already belong to an organization' using errcode = '42501';
  end if;

  insert into public.organizations (name) values (btrim(p_name)) returning id into v_org;
  insert into public.branches (org_id, code, name) values (v_org, upper(btrim(p_branch_code)), btrim(p_branch_name))
    returning id into v_branch;
  insert into public.counters (org_id, branch_id, code, label) values (v_org, v_branch, 'C1', 'Counter 1');
  perform private.seed_role_templates(v_org);
  select id into v_owner_role from public.roles where org_id = v_org and key = 'owner';
  insert into public.memberships (org_id, user_id, role_id, all_branches, created_by)
  values (v_org, v_user, v_owner_role, true, v_user);
  return v_org;
end;
$$;

-- Everything the app shell needs about the signed-in user, in one round trip.
create or replace function public.get_my_context()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'user_id', p.id,
    'display_name', p.display_name,
    'email', p.email,
    'locale', p.locale,
    'memberships', coalesce((
      select jsonb_agg(jsonb_build_object(
        'membership_id', m.id,
        'org_id', o.id,
        'org_name', o.name,
        'is_demo', o.is_demo,
        'timezone', o.timezone,
        'currency', o.currency,
        'role_key', r.key,
        'role_name', r.name,
        'permissions', coalesce((select jsonb_agg(rp.permission_key order by rp.permission_key)
                                 from public.role_permissions rp where rp.role_id = r.id), '[]'::jsonb),
        'branches', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'code', b.code, 'name', b.name) order by b.code)
                              from public.branches b
                              where b.org_id = o.id and b.is_active
                                and (m.all_branches or exists (
                                  select 1 from public.membership_branches mb
                                  where mb.membership_id = m.id and mb.branch_id = b.id))), '[]'::jsonb)
      ) order by o.name)
      from public.memberships m
      join public.organizations o on o.id = m.org_id and o.status = 'active'
      join public.roles r on r.id = m.role_id
      where m.user_id = p.id and m.status = 'active'
    ), '[]'::jsonb)
  )
  from public.profiles p
  where p.id = (select auth.uid())
$$;

-- Invite an employee by e-mail. They join automatically when they sign up with that address.
create or replace function public.invite_member(
  p_org uuid,
  p_email text,
  p_role_key text,
  p_branch_ids uuid[] default '{}'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role public.roles;
  v_invite uuid;
  v_user uuid;
  v_membership uuid;
begin
  if not private.has_permission(p_org, 'studio.team.manage') then
    raise exception 'You do not have permission to invite employees' using errcode = '42501';
  end if;
  select * into v_role from public.roles where org_id = p_org and key = p_role_key;
  if not found then
    raise exception 'Unknown role %', p_role_key using errcode = '22023';
  end if;
  if v_role.rank < coalesce(private.my_rank(p_org), 1000) then
    raise exception 'You cannot grant a role above your own' using errcode = '42501';
  end if;
  if exists (select 1 from unnest(p_branch_ids) b
             where not exists (select 1 from public.branches where org_id = p_org and id = b)) then
    raise exception 'Branch does not belong to this organization' using errcode = '22023';
  end if;

  -- Existing user with that e-mail: add membership directly.
  select id into v_user from public.profiles where lower(email) = lower(btrim(p_email));
  if v_user is not null then
    if exists (select 1 from public.memberships where org_id = p_org and user_id = v_user) then
      raise exception 'This person is already a member' using errcode = '23505';
    end if;
    insert into public.memberships (org_id, user_id, role_id, all_branches, created_by)
    values (p_org, v_user, v_role.id, cardinality(p_branch_ids) = 0, auth.uid())
    returning id into v_membership;
    insert into public.membership_branches (org_id, membership_id, branch_id)
    select p_org, v_membership, b from unnest(p_branch_ids) b;
  end if;

  insert into public.invitations (org_id, email, role_id, branch_ids, invited_by, status, accepted_by)
  values (p_org, lower(btrim(p_email)), v_role.id, p_branch_ids, auth.uid(),
          case when v_user is null then 'pending' else 'accepted' end, v_user)
  returning id into v_invite;

  perform private.write_audit(p_org, 'invitation.created', 'invitation', v_invite::text, null,
    jsonb_build_object('email', lower(btrim(p_email)), 'role', p_role_key, 'branches', p_branch_ids));
  return v_invite;
end;
$$;

create or replace function public.revoke_invitation(p_invitation uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
begin
  select org_id into v_org from public.invitations where id = p_invitation and status = 'pending';
  if v_org is null or not private.has_permission(v_org, 'studio.team.manage') then
    raise exception 'Invitation not found or not allowed' using errcode = '42501';
  end if;
  update public.invitations set status = 'revoked' where id = p_invitation;
  perform private.write_audit(v_org, 'invitation.revoked', 'invitation', p_invitation::text);
end;
$$;

-- Change role and/or status of a member, with escalation and last-owner protection.
create or replace function public.update_membership(
  p_membership uuid,
  p_role_key text default null,
  p_status text default null,
  p_expected_version integer default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_m public.memberships;
  v_new_role public.roles;
  v_my_rank integer;
  v_owner_role uuid;
begin
  select * into v_m from public.memberships where id = p_membership for update;
  if not found or not private.has_permission(v_m.org_id, 'studio.team.manage') then
    raise exception 'Member not found or not allowed' using errcode = '42501';
  end if;
  if p_expected_version is not null and p_expected_version <> v_m.version then
    raise exception 'This member was changed by someone else. Reload and try again.' using errcode = '40001';
  end if;
  if v_m.user_id = auth.uid() then
    raise exception 'You cannot change your own role or status' using errcode = '42501';
  end if;

  v_my_rank := coalesce(private.my_rank(v_m.org_id), 1000);
  if private.role_rank(v_m.role_id) < v_my_rank then
    raise exception 'You cannot change someone above your role' using errcode = '42501';
  end if;

  if p_role_key is not null then
    select * into v_new_role from public.roles where org_id = v_m.org_id and key = p_role_key;
    if not found then
      raise exception 'Unknown role %', p_role_key using errcode = '22023';
    end if;
    if v_new_role.rank < v_my_rank then
      raise exception 'You cannot grant a role above your own' using errcode = '42501';
    end if;
  end if;
  if p_status is not null and p_status not in ('active', 'disabled') then
    raise exception 'Status must be active or disabled' using errcode = '22023';
  end if;

  update public.memberships
  set role_id = coalesce(v_new_role.id, role_id),
      status = coalesce(p_status, status)
  where id = p_membership;

  -- An organization must always keep at least one active owner.
  select id into v_owner_role from public.roles where org_id = v_m.org_id and key = 'owner';
  if not exists (select 1 from public.memberships
                 where org_id = v_m.org_id and role_id = v_owner_role and status = 'active') then
    raise exception 'An organization needs at least one active owner' using errcode = '23514';
  end if;
end;
$$;

-- Replace the permission set of a non-owner role.
create or replace function public.set_role_permissions(p_role uuid, p_permissions text[], p_expected_version integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role public.roles;
begin
  select * into v_role from public.roles where id = p_role for update;
  if not found or not private.has_permission(v_role.org_id, 'studio.roles.manage') then
    raise exception 'Role not found or not allowed' using errcode = '42501';
  end if;
  if v_role.key = 'owner' then
    raise exception 'The owner role always has every permission' using errcode = '42501';
  end if;
  if v_role.version <> p_expected_version then
    raise exception 'This role was changed by someone else. Reload and try again.' using errcode = '40001';
  end if;
  if exists (select 1 from unnest(p_permissions) k where not exists (select 1 from public.permissions where key = k)) then
    raise exception 'Unknown permission key' using errcode = '22023';
  end if;

  delete from public.role_permissions where role_id = p_role and permission_key <> all (p_permissions);
  insert into public.role_permissions (org_id, role_id, permission_key)
  select v_role.org_id, p_role, k from unnest(p_permissions) k
  on conflict do nothing;
  update public.roles set updated_at = now() where id = p_role; -- bumps version
end;
$$;

revoke execute on function public.create_organization(text, text, text) from public, anon;
revoke execute on function public.get_my_context() from public, anon;
revoke execute on function public.invite_member(uuid, text, text, uuid[]) from public, anon;
revoke execute on function public.revoke_invitation(uuid) from public, anon;
revoke execute on function public.update_membership(uuid, text, text, integer) from public, anon;
revoke execute on function public.set_role_permissions(uuid, text[], integer) from public, anon;
grant execute on function public.create_organization(text, text, text) to authenticated;
grant execute on function public.get_my_context() to authenticated;
grant execute on function public.invite_member(uuid, text, text, uuid[]) to authenticated;
grant execute on function public.revoke_invitation(uuid) to authenticated;
grant execute on function public.update_membership(uuid, text, text, integer) to authenticated;
grant execute on function public.set_role_permissions(uuid, text[], integer) to authenticated;
