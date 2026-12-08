-- A key now belongs to one environment of its application (the caller's own: development,
-- staging, production, or whatever name the admin gives it). An application holds one
-- unrevoked key per environment, and versions count per application and environment.

-- Keys issued before this column existed count as production keys.
alter table public.api_key add column environment text not null default 'production';
alter table public.api_key alter column environment drop default;
-- Free text, stored trimmed and in lowercase so that "Staging" and "staging" are one environment.
alter table public.api_key add constraint api_key_environment_check
  check (environment = lower(btrim(environment)) and char_length(environment) between 1 and 50);

alter table public.api_key drop constraint api_key_application_id_version_key;
alter table public.api_key add constraint api_key_application_environment_version_key
  unique (application_id, environment, version);

-- At most one unrevoked key per application and environment.
drop index public.api_key_one_active_per_application;
create unique index api_key_one_active_per_environment
  on public.api_key (application_id, environment) where revoked_at is null;

drop function public.register_user(text, text, text, text, text, text, text, text, uuid);
drop function public.reissue_api_key(uuid, text, uuid);
drop function public.revoke_api_key(uuid, uuid);
drop function public.find_api_key_by_hash(text);
drop function public.list_user_applications();

-- Creates a user, their first application and key version 1 for one environment, or nothing at all.
create function public.register_user(
  p_first_name text,
  p_last_names text,
  p_business_name text,
  p_tier text,
  p_email text,
  p_application_name text,
  p_application_hash text,
  p_environment text,
  p_key_hash text,
  p_admin_id uuid
) returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_user public."user";
  v_application public.application;
  v_key public.api_key;
begin
  insert into public."user" (first_name, last_names, business_name, tier, email)
  values (p_first_name, p_last_names, p_business_name, p_tier, p_email)
  returning * into v_user;

  insert into public.application (user_id, name, hash)
  values (v_user.id, p_application_name, p_application_hash)
  returning * into v_application;

  insert into public.api_key (version, application_id, user_id, environment, key_hash, issued_by)
  values (1, v_application.id, v_user.id, p_environment, p_key_hash, p_admin_id)
  returning * into v_key;

  return jsonb_build_object(
    'user', to_jsonb(v_user),
    'application', to_jsonb(v_application),
    'api_key', to_jsonb(v_key) - 'key_hash'
  );
end;
$$;

-- Issues the application's next key for one environment: revokes that environment's current
-- key (if any) and inserts the next version, or version 1 for an environment without keys.
-- Keys of the application's other environments are not touched.
-- The row lock on the application makes concurrent issues and revokes run one after another.
create function public.issue_api_key(
  p_application_id uuid,
  p_environment text,
  p_key_hash text,
  p_admin_id uuid
) returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_version integer;
  v_key public.api_key;
begin
  select a.user_id into v_user_id
  from public.application a
  where a.id = p_application_id and a.deleted_at is null
  for update;

  if not found then
    raise exception 'application % not found', p_application_id using errcode = 'P0002';
  end if;

  update public.api_key k
  set revoked_at = now(), revoked_by = p_admin_id
  where k.application_id = p_application_id
    and k.environment = p_environment
    and k.revoked_at is null;

  select coalesce(max(k.version), 0) + 1 into v_version
  from public.api_key k
  where k.application_id = p_application_id and k.environment = p_environment;

  insert into public.api_key (version, application_id, user_id, environment, key_hash, issued_by)
  values (v_version, p_application_id, v_user_id, p_environment, p_key_hash, p_admin_id)
  returning * into v_key;

  return to_jsonb(v_key) - 'key_hash';
end;
$$;

-- Revokes the application's current key for one environment without issuing a new one.
-- Returns the revoked row, or null when that environment has no unrevoked key.
create function public.revoke_api_key(
  p_application_id uuid,
  p_environment text,
  p_admin_id uuid
) returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_key public.api_key;
begin
  perform 1
  from public.application a
  where a.id = p_application_id and a.deleted_at is null
  for update;

  if not found then
    raise exception 'application % not found', p_application_id using errcode = 'P0002';
  end if;

  update public.api_key k
  set revoked_at = now(), revoked_by = p_admin_id
  where k.application_id = p_application_id
    and k.environment = p_environment
    and k.revoked_at is null
  returning * into v_key;

  if not found then
    return null;
  end if;

  return to_jsonb(v_key) - 'key_hash';
end;
$$;

-- For the API middleware: everything it needs about a key, in one call.
-- Revoked keys are returned (with revoked_at set). Keys of a soft-deleted application
-- or user are not, so they look like unknown keys.
create function public.find_api_key_by_hash(p_key_hash text)
returns table (
  id uuid,
  version integer,
  environment text,
  key_hash text,
  revoked_at timestamptz,
  application_id uuid,
  application_hash text,
  user_id uuid,
  tier text
)
language sql
stable
set search_path = ''
as $$
  select k.id, k.version, k.environment, k.key_hash, k.revoked_at, a.id, a.hash, u.id, u.tier
  from public.api_key k
  join public.application a on a.id = k.application_id
  join public."user" u on u.id = k.user_id
  where k.key_hash = p_key_hash
    and a.deleted_at is null
    and u.deleted_at is null;
$$;

-- For the admin screen: one row per application and environment, with that environment's
-- latest key version (or one row with null application columns for a user without any).
create function public.list_user_applications()
returns table (
  user_id uuid,
  first_name text,
  last_names text,
  business_name text,
  tier text,
  email text,
  user_created_at timestamptz,
  application_id uuid,
  application_name text,
  application_hash text,
  application_created_at timestamptz,
  key_id uuid,
  key_environment text,
  key_version integer,
  key_issued_at timestamptz,
  key_revoked_at timestamptz
)
language sql
stable
set search_path = ''
as $$
  select u.id, u.first_name, u.last_names, u.business_name, u.tier, u.email, u.created_at,
         a.id, a.name, a.hash, a.created_at,
         k.id, k.environment, k.version, k.issued_at, k.revoked_at
  from public."user" u
  left join public.application a on a.user_id = u.id and a.deleted_at is null
  left join lateral (
    select distinct on (k1.environment)
           k1.id, k1.environment, k1.version, k1.issued_at, k1.revoked_at
    from public.api_key k1
    where k1.application_id = a.id
    order by k1.environment, k1.version desc
  ) k on true
  where u.deleted_at is null
  order by u.created_at desc, u.id, a.created_at, a.id, k.environment;
$$;

revoke execute on function
  public.register_user(text, text, text, text, text, text, text, text, text, uuid)
  from public, anon, authenticated;
revoke execute on function public.issue_api_key(uuid, text, text, uuid)
  from public, anon, authenticated;
revoke execute on function public.revoke_api_key(uuid, text, uuid)
  from public, anon, authenticated;
revoke execute on function public.find_api_key_by_hash(text) from public, anon, authenticated;
revoke execute on function public.list_user_applications() from public, anon, authenticated;

grant execute on function
  public.register_user(text, text, text, text, text, text, text, text, text, uuid)
  to service_role;
grant execute on function public.issue_api_key(uuid, text, text, uuid) to service_role;
grant execute on function public.revoke_api_key(uuid, text, uuid) to service_role;
grant execute on function public.find_api_key_by_hash(text) to service_role;
grant execute on function public.list_user_applications() to service_role;
