-- A hosted Supabase project no longer grants table privileges to the API roles by
-- default, so the Worker's role is granted them here. anon and authenticated get
-- nothing: with row level security on and no policies they could read no row anyway.
grant select, insert, update, delete on table
  public.catalogue_import,
  public.address,
  public."user",
  public.admin_user,
  public.application,
  public.api_key
to service_role;

revoke all on table
  public.catalogue_import,
  public.address,
  public."user",
  public.admin_user,
  public.application,
  public.api_key
from anon, authenticated;
