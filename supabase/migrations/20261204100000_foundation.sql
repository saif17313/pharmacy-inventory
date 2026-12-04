-- Phase 1 / migration 1: extensions, private helper schema, shared trigger functions.
-- Forward-only. Rollback strategy: write a new forward migration (see docs/architecture.md#migrations).

create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;
create extension if not exists pgcrypto with schema extensions;

-- Helpers that RLS policies call live in a schema that is NOT exposed through the Data API.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- updated_at + optimistic version bump for mutable records.
create or replace function private.touch_row()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' then
    new.version := old.version + 1;
  end if;
  return new;
end;
$$;

-- Append-only guard for ledgers and audit tables.
create or replace function private.forbid_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception '% is append-only; % is not allowed', tg_table_name, tg_op
    using errcode = 'insufficient_privilege';
end;
$$;

-- Normalise text for search and uniqueness: NFKC, case-fold, collapse whitespace.
create or replace function private.normalize_text(p text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select nullif(btrim(regexp_replace(lower(normalize(coalesce(p, ''), NFKC)), '\s+', ' ', 'g')), '')
$$;

-- Business date for Bangladesh operations (timestamps are stored in UTC).
create or replace function private.business_date(p_at timestamptz default now(), p_tz text default 'Asia/Dhaka')
returns date
language sql
stable
set search_path = ''
as $$
  select (p_at at time zone p_tz)::date
$$;
