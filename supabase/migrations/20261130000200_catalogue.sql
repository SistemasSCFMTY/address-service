-- One row per run of scripts/import-catalogue.
create table public.catalogue_import (
  id bigint generated always as identity primary key,
  source_file_name text not null,
  rows_sent integer not null default 0,
  rows_inserted integer not null default 0,
  rows_soft_deleted integer not null default 0,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);

-- One row per settlement (colonia) of the SEPOMEX catalogue.
create table public.address (
  id bigint generated always as identity primary key,
  -- Hash of the catalogue fields below, trimmed. Computed in Postgres by the import function.
  row_hash text not null unique,
  import_id bigint not null references public.catalogue_import (id),
  last_seen_import_id bigint not null references public.catalogue_import (id),
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  postal_code text not null check (postal_code ~ '^[0-9]{5}$'),
  neighborhood text not null,
  neighborhood_type text not null,
  zone text not null,
  municipality text not null,
  city text,
  state text not null,
  -- INEGI c_estado, '01' to '32'.
  state_code text not null check (state_code ~ '^[0-9]{2}$'),
  -- 'simple', not 'spanish': stemming and stop words would drop «de», «la» and mangle place names.
  postal_code_ts tsvector generated always as (to_tsvector('simple', public.f_unaccent(postal_code))) stored,
  neighborhood_ts tsvector generated always as (to_tsvector('simple', public.f_unaccent(neighborhood))) stored,
  municipality_ts tsvector generated always as (to_tsvector('simple', public.f_unaccent(municipality))) stored,
  state_ts tsvector generated always as (to_tsvector('simple', public.f_unaccent(state))) stored
);

create index address_postal_code_ts_idx on public.address using gin (postal_code_ts);
create index address_neighborhood_ts_idx on public.address using gin (neighborhood_ts);
create index address_municipality_ts_idx on public.address using gin (municipality_ts);
create index address_state_ts_idx on public.address using gin (state_ts);

-- Text in the middle of a word (ILIKE '%ngel%').
create index address_neighborhood_trgm_idx
  on public.address using gin (public.f_unaccent(neighborhood) extensions.gin_trgm_ops);
create index address_municipality_trgm_idx
  on public.address using gin (public.f_unaccent(municipality) extensions.gin_trgm_ops);

-- RLS with no policies: only the service's server-side connection reads these tables.
alter table public.catalogue_import enable row level security;
alter table public.address enable row level security;
