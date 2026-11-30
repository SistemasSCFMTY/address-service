-- Login lookup: case-insensitive on the email (served by admin_user_email_key),
-- ignoring soft-deleted admins. PostgREST can't filter on lower(email) directly.
create function public.find_admin_user_by_email(p_email text)
returns setof public.admin_user
language sql
stable
security invoker
set search_path = ''
as $$
  select *
  from public.admin_user
  where lower(email) = lower(p_email)
    and deleted_at is null
  limit 1;
$$;

-- Only the service's server-side connection calls it (RLS already hides the rows from the rest).
revoke execute on function public.find_admin_user_by_email(text) from public, anon, authenticated;
grant execute on function public.find_admin_user_by_email(text) to service_role;
