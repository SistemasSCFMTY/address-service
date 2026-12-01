-- Whoever requests a key.
create table public."user" (
  id uuid primary key default gen_random_uuid(),
  first_name text not null,
  last_names text not null,
  business_name text,
  tier text not null check (tier in ('closed', 'open')),
  email text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index user_email_key on public."user" (lower(email));
create trigger user_set_updated_at before update on public."user"
  for each row execute function public.set_updated_at();

-- Accounts that can open /admin. Created only with scripts/create-admin.
create table public.admin_user (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  -- PBKDF2-SHA256, encoded with its salt and iteration count.
  password_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index admin_user_email_key on public.admin_user (lower(email));
create trigger admin_user_set_updated_at before update on public.admin_user
  for each row execute function public.set_updated_at();

create table public.application (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public."user" (id),
  name text not null,
  -- Random identifier we issue at registration. Not the secret: stored as issued.
  hash text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  -- Target of api_key's composite foreign key.
  unique (id, user_id)
);
create index application_user_id_idx on public.application (user_id);
create trigger application_set_updated_at before update on public.application
  for each row execute function public.set_updated_at();

-- Full issuing history: a new key revokes the previous row and inserts the next version.
create table public.api_key (
  id uuid primary key default gen_random_uuid(),
  -- Counter per application: 1 at first issue, +1 on each new key.
  version integer not null check (version >= 1),
  application_id uuid not null,
  user_id uuid not null references public."user" (id),
  -- SHA-256 of the key, hex. The key itself is never stored.
  key_hash text not null unique,
  issued_at timestamptz not null default now(),
  issued_by uuid not null references public.admin_user (id),
  revoked_at timestamptz,
  revoked_by uuid references public.admin_user (id),
  unique (application_id, version),
  -- The key's user is always its application's user.
  foreign key (application_id, user_id) references public.application (id, user_id),
  check ((revoked_at is null) = (revoked_by is null))
);
-- At most one unrevoked key per application.
create unique index api_key_one_active_per_application
  on public.api_key (application_id) where revoked_at is null;
create index api_key_user_id_idx on public.api_key (user_id);

-- RLS with no policies: only the service's server-side connection reads these tables.
alter table public."user" enable row level security;
alter table public.admin_user enable row level security;
alter table public.application enable row level security;
alter table public.api_key enable row level security;
