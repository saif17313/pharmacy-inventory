-- Phase 1 / migration 3: authorization helpers, row level security, profile sync.

-- ---------------------------------------------------------------- helpers (private schema)
create or replace function private.active_membership(p_org uuid)
returns public.memberships
language sql
stable
security definer
set search_path = ''
as $$
  select m.*
  from public.memberships m
  join public.organizations o on o.id = m.org_id and o.status = 'active'
  where m.org_id = p_org and m.user_id = (select auth.uid()) and m.status = 'active'
$$;

create or replace function private.is_member(p_org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.memberships m
    join public.organizations o on o.id = m.org_id and o.status = 'active'
    where m.org_id = p_org and m.user_id = (select auth.uid()) and m.status = 'active'
  )
$$;

create or replace function private.has_permission(p_org uuid, p_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.memberships m
    join public.organizations o on o.id = m.org_id and o.status = 'active'
    join public.role_permissions rp on rp.role_id = m.role_id
    where m.org_id = p_org
      and m.user_id = (select auth.uid())
      and m.status = 'active'
      and rp.permission_key = p_permission
  )
$$;

create or replace function private.has_branch_access(p_org uuid, p_branch uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.memberships m
    join public.organizations o on o.id = m.org_id and o.status = 'active'
    where m.org_id = p_org
      and m.user_id = (select auth.uid())
      and m.status = 'active'
      and (
        m.all_branches
        or exists (select 1 from public.membership_branches mb where mb.membership_id = m.id and mb.branch_id = p_branch)
      )
  )
$$;

create or replace function private.role_rank(p_role uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select rank from public.roles where id = p_role
$$;

create or replace function private.my_rank(p_org uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select r.rank from public.memberships m join public.roles r on r.id = m.role_id
  where m.org_id = p_org and m.user_id = (select auth.uid()) and m.status = 'active'
$$;

revoke all on all functions in schema private from public;
grant execute on function private.is_member(uuid) to authenticated;
grant execute on function private.has_permission(uuid, text) to authenticated;
grant execute on function private.has_branch_access(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------- profile sync with auth.users
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  inv record;
  v_membership uuid;
begin
  insert into public.profiles (id, display_name, email)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(new.email, '@', 1)),
    lower(new.email)
  )
  on conflict (id) do nothing;

  -- Accept pending invitations addressed to this e-mail address.
  for inv in
    select * from public.invitations
    where lower(email) = lower(new.email) and status = 'pending' and expires_at > now()
  loop
    insert into public.memberships (org_id, user_id, role_id, created_by, all_branches)
    values (inv.org_id, new.id, inv.role_id, inv.invited_by, cardinality(inv.branch_ids) = 0)
    on conflict (org_id, user_id) do nothing
    returning id into v_membership;

    if v_membership is not null then
      insert into public.membership_branches (org_id, membership_id, branch_id)
      select inv.org_id, v_membership, b from unnest(inv.branch_ids) as b
      on conflict do nothing;
    end if;

    update public.invitations set status = 'accepted', accepted_by = new.id where id = inv.id;
    insert into public.audit_logs (org_id, actor_id, action, entity_type, entity_id, after_data)
    values (inv.org_id, new.id, 'invitation.accepted', 'invitation', inv.id::text, jsonb_build_object('email', lower(new.email)));
  end loop;
  return new;
end;
$$;

create trigger on_auth_user_created_v4
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------- RLS
alter table public.organizations enable row level security;
alter table public.branches enable row level security;
alter table public.counters enable row level security;
alter table public.profiles enable row level security;
alter table public.permissions enable row level security;
alter table public.roles enable row level security;
alter table public.role_permissions enable row level security;
alter table public.memberships enable row level security;
alter table public.membership_branches enable row level security;
alter table public.invitations enable row level security;
alter table public.audit_logs enable row level security;

-- Direct writes are limited; most changes go through audited RPCs.
revoke insert, update, delete on public.organizations, public.roles, public.role_permissions,
  public.memberships, public.membership_branches, public.invitations, public.audit_logs, public.permissions
  from anon, authenticated;
revoke all on all tables in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke execute on functions from anon, public;

create policy "members read their organization" on public.organizations
  for select to authenticated using ((select private.is_member(id)));

create policy "members read branches" on public.branches
  for select to authenticated using ((select private.is_member(org_id)));
create policy "business managers write branches" on public.branches
  for insert to authenticated with check ((select private.has_permission(org_id, 'studio.business.manage')));
create policy "business managers update branches" on public.branches
  for update to authenticated
  using ((select private.has_permission(org_id, 'studio.business.manage')))
  with check ((select private.has_permission(org_id, 'studio.business.manage')));

create policy "members read counters" on public.counters
  for select to authenticated using ((select private.is_member(org_id)));
create policy "business managers write counters" on public.counters
  for insert to authenticated with check ((select private.has_permission(org_id, 'studio.business.manage')));
create policy "business managers update counters" on public.counters
  for update to authenticated
  using ((select private.has_permission(org_id, 'studio.business.manage')))
  with check ((select private.has_permission(org_id, 'studio.business.manage')));

create policy "read own or co-member profiles" on public.profiles
  for select to authenticated using (
    id = (select auth.uid())
    or exists (
      select 1 from public.memberships theirs
      where theirs.user_id = profiles.id and (select private.is_member(theirs.org_id))
    )
  );
create policy "update own profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));
revoke update on public.profiles from authenticated;
grant update (display_name, phone, locale) on public.profiles to authenticated;

create policy "authenticated read permission catalogue" on public.permissions
  for select to authenticated using (true);

create policy "members read roles" on public.roles
  for select to authenticated using ((select private.is_member(org_id)));
create policy "members read role permissions" on public.role_permissions
  for select to authenticated using ((select private.is_member(org_id)));

create policy "read own or team memberships" on public.memberships
  for select to authenticated using (
    user_id = (select auth.uid()) or (select private.has_permission(org_id, 'studio.team.view'))
  );
create policy "read own or team membership branches" on public.membership_branches
  for select to authenticated using (
    exists (select 1 from public.memberships m where m.id = membership_id and m.user_id = (select auth.uid()))
    or (select private.has_permission(org_id, 'studio.team.view'))
  );

create policy "team managers read invitations" on public.invitations
  for select to authenticated using ((select private.has_permission(org_id, 'studio.team.view')));

create policy "auditors read audit log" on public.audit_logs
  for select to authenticated using ((select private.has_permission(org_id, 'audit.view')));

-- ---------------------------------------------------------------- row-level audit for configuration tables
create or replace function private.audit_row()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
  v_id text;
  v_row jsonb;
begin
  if tg_op = 'DELETE' then
    v_row := to_jsonb(old);
  else
    v_row := to_jsonb(new);
  end if;
  v_org := (case when tg_table_name = 'organizations' then v_row ->> 'id' else v_row ->> 'org_id' end)::uuid;
  v_id := coalesce(v_row ->> 'id', v_row ->> 'role_id');
  perform private.write_audit(
    v_org,
    tg_table_name || '.' || lower(tg_op),
    tg_table_name,
    v_id,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return coalesce(new, old);
end;
$$;

create trigger organizations_audit after insert or update or delete on public.organizations
  for each row execute function private.audit_row();
create trigger branches_audit after insert or update or delete on public.branches
  for each row execute function private.audit_row();
create trigger counters_audit after insert or update or delete on public.counters
  for each row execute function private.audit_row();
create trigger roles_audit after insert or update or delete on public.roles
  for each row execute function private.audit_row();
create trigger role_permissions_audit after insert or update or delete on public.role_permissions
  for each row execute function private.audit_row();
create trigger memberships_audit after insert or update or delete on public.memberships
  for each row execute function private.audit_row();
