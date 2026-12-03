-- Functions behind the catalogue import endpoints (scripts/import-catalogue posts to the Worker,
-- the Worker calls these through RPC). Both return a jsonb object whose `status` tells the
-- Worker what happened, so it never has to parse an error message.

-- Takes one batch of catalogue rows, hashes each one and inserts the new ones.
-- p_rows: a JSON array of objects with the keys postal_code, neighborhood, neighborhood_type,
-- zone, municipality, city (optional), state, state_code.
-- status: 'ok' | 'not_found' | 'already_finished'.
create function public.import_catalogue_batch(p_import_id bigint, p_rows jsonb)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_finished_at timestamptz;
  v_sent integer;
  v_inserted integer;
begin
  -- Locks the run: batches of the same run are applied one at a time, so the counters add up.
  select finished_at into v_finished_at
  from public.catalogue_import
  where id = p_import_id
  for update;

  if not found then
    return jsonb_build_object('status', 'not_found');
  end if;
  if v_finished_at is not null then
    return jsonb_build_object('status', 'already_finished');
  end if;

  with input as (
    select
      btrim(r.postal_code) as postal_code,
      btrim(r.neighborhood) as neighborhood,
      btrim(r.neighborhood_type) as neighborhood_type,
      btrim(r.zone) as zone,
      btrim(r.municipality) as municipality,
      nullif(btrim(r.city), '') as city,
      btrim(r.state) as state,
      btrim(r.state_code) as state_code
    from jsonb_to_recordset(p_rows) as r (
      postal_code text,
      neighborhood text,
      neighborhood_type text,
      zone text,
      municipality text,
      city text,
      state text,
      state_code text
    )
  ),
  hashed as (
    select
      i.*,
      -- SHA-256 over the eight trimmed fields, joined with the unit separator (U+001F) so
      -- ('ab', 'c') and ('a', 'bc') differ. A missing city hashes as an empty string.
      encode(
        sha256(
          convert_to(
            concat_ws(
              chr(31),
              i.postal_code,
              i.neighborhood,
              i.neighborhood_type,
              i.zone,
              i.municipality,
              coalesce(i.city, ''),
              i.state,
              i.state_code
            ),
            'UTF8'
          )
        ),
        'hex'
      ) as row_hash
    from input as i
  ),
  -- Runs on the snapshot taken before `inserted`, so it only touches rows that already existed.
  -- Rows this run has already marked are left alone (no needless row versions).
  seen as (
    update public.address as a
    set last_seen_import_id = p_import_id, deleted_at = null
    where a.row_hash in (select h.row_hash from hashed as h)
      and (a.last_seen_import_id <> p_import_id or a.deleted_at is not null)
    returning 1
  ),
  inserted as (
    insert into public.address (
      row_hash, import_id, last_seen_import_id,
      postal_code, neighborhood, neighborhood_type, zone, municipality, city, state, state_code
    )
    select distinct on (h.row_hash)
      h.row_hash, p_import_id, p_import_id,
      h.postal_code, h.neighborhood, h.neighborhood_type, h.zone, h.municipality, h.city,
      h.state, h.state_code
    from hashed as h
    on conflict (row_hash) do nothing
    returning 1
  )
  select
    (select count(*) from hashed),
    (select count(*) from inserted)
  into v_sent, v_inserted;

  update public.catalogue_import
  set rows_sent = rows_sent + v_sent, rows_inserted = rows_inserted + v_inserted
  where id = p_import_id;

  return jsonb_build_object('status', 'ok', 'rows_sent', v_sent, 'rows_inserted', v_inserted);
end;
$$;

-- Closes a run: soft-deletes every live row the run didn't see.
-- Refuses (changing nothing) when the run sent fewer rows than 90% of the live rows, so a cut
-- file can't wipe the catalogue. On an empty catalogue the live rows are the ones this run
-- inserted, so a first import always passes.
-- status: 'ok' | 'not_found' | 'already_finished' | 'too_few_rows'.
create function public.finish_catalogue_import(p_import_id bigint)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_import public.catalogue_import%rowtype;
  v_live bigint;
  v_soft_deleted integer;
begin
  select * into v_import
  from public.catalogue_import
  where id = p_import_id
  for update;

  if not found then
    return jsonb_build_object('status', 'not_found');
  end if;
  if v_import.finished_at is not null then
    return jsonb_build_object('status', 'already_finished');
  end if;

  select count(*) into v_live from public.address where deleted_at is null;

  if v_import.rows_sent::bigint * 10 < v_live * 9 then
    return jsonb_build_object(
      'status', 'too_few_rows',
      'rows_sent', v_import.rows_sent,
      'live_rows', v_live
    );
  end if;

  update public.address
  set deleted_at = now()
  where deleted_at is null and last_seen_import_id <> p_import_id;
  get diagnostics v_soft_deleted = row_count;

  update public.catalogue_import
  set rows_soft_deleted = v_soft_deleted, finished_at = now()
  where id = p_import_id;

  return jsonb_build_object(
    'status', 'ok',
    'rows_sent', v_import.rows_sent,
    'rows_inserted', v_import.rows_inserted,
    'rows_soft_deleted', v_soft_deleted
  );
end;
$$;

revoke execute on function public.import_catalogue_batch(bigint, jsonb) from public, anon, authenticated;
revoke execute on function public.finish_catalogue_import(bigint) from public, anon, authenticated;
grant execute on function public.import_catalogue_batch(bigint, jsonb) to service_role;
grant execute on function public.finish_catalogue_import(bigint) to service_role;
