-- Phase 1 / migration 2: organizations, branches, counters, profiles, roles, permissions,
-- memberships, invitations and the append-only audit log.
-- Every tenant-owned table carries org_id and exposes UNIQUE (org_id, id) so children
-- can use composite foreign keys that make cross-tenant references impossible.

-- ---------------------------------------------------------------- organizations
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 2 and 120),
  legal_name text,
  timezone text not null default 'Asia/Dhaka',
  currency text not null default 'BDT' check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'active' check (status in ('active', 'suspended', 'archived')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1
);
create trigger organizations_touch before update on public.organizations
  for each row execute function private.touch_row();

-- ---------------------------------------------------------------- branches / counters
create table public.branches (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete restrict,
  code text not null check (code ~ '^[A-Z0-9][A-Z0-9_-]{0,15}$'),
  name text not null check (length(btrim(name)) between 2 and 120),
  address text,
  phone text,
  opening_hours jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  unique (org_id, id),
  unique (org_id, code)
);
create trigger branches_touch before update on public.branches
  for each row execute function private.touch_row();

create table public.counters (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  branch_id uuid not null,
  code text not null check (code ~ '^[A-Z0-9][A-Z0-9_-]{0,15}$'),
  label text not null,
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  unique (org_id, id),
  unique (branch_id, code),
  foreign key (org_id, branch_id) references public.branches (org_id, id) on delete restrict
);
create trigger counters_touch before update on public.counters
  for each row execute function private.touch_row();

-- ---------------------------------------------------------------- profiles
-- One row per auth user. No password or role data here: Supabase Auth owns credentials,
-- memberships own authorization. User metadata is never trusted for roles.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  email text,
  phone text,
  locale text not null default 'en' check (locale in ('en', 'bn')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1
);
create trigger profiles_touch before update on public.profiles
  for each row execute function private.touch_row();

-- ---------------------------------------------------------------- permissions / roles
-- Permission keys are defined in code (src/features/identity/permissions.ts) and mirrored here.
create table public.permissions (
  key text primary key check (key ~ '^[a-z]+(\.[a-z_]+)+$'),
  area text not null,
  description text not null,
  is_sensitive boolean not null default false
);

create table public.roles (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete restrict,
  key text not null check (key ~ '^[a-z][a-z0-9_]{1,39}$'),
  name text not null,
  description text,
  is_system boolean not null default false,
  rank integer not null default 100, -- lower = more privileged; used to stop privilege escalation
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  unique (org_id, id),
  unique (org_id, key)
);
create trigger roles_touch before update on public.roles
  for each row execute function private.touch_row();

create table public.role_permissions (
  org_id uuid not null,
  role_id uuid not null,
  permission_key text not null references public.permissions (key) on delete restrict,
  primary key (role_id, permission_key),
  foreign key (org_id, role_id) references public.roles (org_id, id) on delete cascade
);

-- ---------------------------------------------------------------- memberships
create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete restrict,
  user_id uuid not null references public.profiles (id) on delete restrict,
  role_id uuid not null,
  status text not null default 'active' check (status in ('active', 'disabled')),
  all_branches boolean not null default false,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  unique (org_id, id),
  unique (org_id, user_id),
  foreign key (org_id, role_id) references public.roles (org_id, id) on delete restrict
);
create index memberships_user_idx on public.memberships (user_id) where status = 'active';
create trigger memberships_touch before update on public.memberships
  for each row execute function private.touch_row();

create table public.membership_branches (
  org_id uuid not null,
  membership_id uuid not null,
  branch_id uuid not null,
  primary key (membership_id, branch_id),
  foreign key (org_id, membership_id) references public.memberships (org_id, id) on delete cascade,
  foreign key (org_id, branch_id) references public.branches (org_id, id) on delete restrict
);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete restrict,
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role_id uuid not null,
  branch_ids uuid[] not null default '{}',
  status text not null default 'pending' check (status in ('pending', 'accepted', 'revoked')),
  invited_by uuid references public.profiles (id),
  accepted_by uuid references public.profiles (id),
  expires_at timestamptz not null default now() + interval '14 days',
  created_at timestamptz not null default now(),
  unique (org_id, id),
  foreign key (org_id, role_id) references public.roles (org_id, id) on delete restrict
);
create unique index invitations_open_email_uq on public.invitations (org_id, lower(email)) where status = 'pending';

-- ---------------------------------------------------------------- audit log (append-only)
create table public.audit_logs (
  id bigint generated always as identity primary key,
  org_id uuid references public.organizations (id) on delete restrict,
  actor_id uuid,
  action text not null,
  entity_type text not null,
  entity_id text,
  before_data jsonb,
  after_data jsonb,
  request_id text,
  occurred_at timestamptz not null default now()
);
create index audit_logs_org_time_idx on public.audit_logs (org_id, occurred_at desc);
create trigger audit_logs_append_only before update or delete on public.audit_logs
  for each row execute function private.forbid_mutation();

-- Redacts keys that look like secrets before anything is written to the audit log.
create or replace function private.redact(p jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select case
    when p is null then null
    when jsonb_typeof(p) <> 'object' then p
    else (
      select coalesce(jsonb_object_agg(
        k,
        case when k ~* '(secret|password|token|api_?key|pin|cvv|pan)' then '"[redacted]"'::jsonb else v end
      ), '{}'::jsonb)
      from jsonb_each(p) as e (k, v)
    )
  end
$$;

create or replace function private.write_audit(
  p_org uuid, p_action text, p_entity_type text, p_entity_id text,
  p_before jsonb default null, p_after jsonb default null
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_logs (org_id, actor_id, action, entity_type, entity_id, before_data, after_data, request_id)
  values (
    p_org, auth.uid(), p_action, p_entity_type, p_entity_id,
    private.redact(p_before), private.redact(p_after),
    nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-request-id'
  )
$$;
