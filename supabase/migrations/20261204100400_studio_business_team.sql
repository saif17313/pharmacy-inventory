-- Phase 1 / migration 5: Studio commands for business details and team listing.

create or replace function public.update_organization(
  p_org uuid,
  p_name text,
  p_legal_name text,
  p_expected_version integer
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_version integer;
begin
  if not private.has_permission(p_org, 'studio.business.manage') then
    raise exception 'You do not have permission to edit business details' using errcode = '42501';
  end if;
  if length(btrim(coalesce(p_name, ''))) < 2 then
    raise exception 'Name must have at least 2 characters' using errcode = '22023';
  end if;
  update public.organizations
  set name = btrim(p_name), legal_name = nullif(btrim(coalesce(p_legal_name, '')), '')
  where id = p_org and version = p_expected_version
  returning version into v_version;
  if v_version is null then
    raise exception 'These details were changed by someone else. Reload and try again.' using errcode = '40001';
  end if;
  return v_version;
end;
$$;

create or replace function public.list_team(p_org uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.has_permission(p_org, 'studio.team.view') then
    raise exception 'You do not have permission to view the team' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'members', coalesce((
      select jsonb_agg(jsonb_build_object(
        'membership_id', m.id,
        'user_id', m.user_id,
        'display_name', p.display_name,
        'email', p.email,
        'role_key', r.key,
        'role_name', r.name,
        'role_rank', r.rank,
        'status', m.status,
        'all_branches', m.all_branches,
        'branch_ids', coalesce((select jsonb_agg(mb.branch_id) from public.membership_branches mb where mb.membership_id = m.id), '[]'::jsonb),
        'version', m.version,
        'created_at', m.created_at
      ) order by r.rank, p.display_name)
      from public.memberships m
      join public.profiles p on p.id = m.user_id
      join public.roles r on r.id = m.role_id
      where m.org_id = p_org
    ), '[]'::jsonb),
    'invitations', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', i.id, 'email', i.email, 'role_key', r.key, 'role_name', r.name,
        'expires_at', i.expires_at, 'created_at', i.created_at
      ) order by i.created_at desc)
      from public.invitations i
      join public.roles r on r.id = i.role_id
      where i.org_id = p_org and i.status = 'pending' and i.expires_at > now()
    ), '[]'::jsonb),
    'roles', coalesce((
      select jsonb_agg(jsonb_build_object('key', r.key, 'name', r.name, 'rank', r.rank) order by r.rank)
      from public.roles r where r.org_id = p_org
    ), '[]'::jsonb)
  );
end;
$$;

revoke execute on function public.update_organization(uuid, text, text, integer) from public, anon;
revoke execute on function public.list_team(uuid) from public, anon;
grant execute on function public.update_organization(uuid, text, text, integer) to authenticated;
grant execute on function public.list_team(uuid) to authenticated;
