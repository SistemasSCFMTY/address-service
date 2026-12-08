-- The prefix terms for one search word, as text ready to cast to tsquery ('san':* & 'angel':*).
-- Null when the word has nothing to search for (only punctuation).
--
-- The word goes through the same parser that built the tsvector columns, as plain text, so it is
-- cut the way the catalogue was ("1/2", "s.t.e.m.a" and "-28" stay whole) and tsquery operators
-- (& | ! : * ( ) < >) never act as operators. A hyphenated word gives its parts only
-- ("angel-inn": angel, inn), so it also finds the name written with a space. Each lexeme is
-- quoted the tsquery way (quotes and backslashes doubled).
create function public.search_prefix_terms(word text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select string_agg(
    '''' || replace(replace(lexeme, '\', '\\'), '''', '''''') || ''':*',
    ' & ' order by lexeme
  )
  from (
    select distinct lower(token) as lexeme
    from pg_catalog.ts_parse('default', public.f_unaccent(word))
    -- 12, 13, 14, 23: blank, tag, protocol and entity, which the 'simple' configuration drops.
    -- 15, 16, 17: a whole hyphenated word, whose parts come as their own tokens.
    where tokid not in (12, 13, 14, 23, 15, 16, 17)
  ) lexemes
$$;

-- The catalogue search behind GET /v1/addresses.
--   * Filters combine with AND. A null or blank filter is not applied; with none, nothing matches.
--   * A filter's value is split into words at whitespace, and every word must match. Accents and
--     case don't matter. A word with nothing to search for (only punctuation, as the "-" in
--     "Centro - Sur") is skipped; a filter where every word is like that matches nothing.
--   * CP and Estado: each word is a prefix term.
--   * Colonia and Municipio: each word is a prefix term, or text anywhere inside the name when it
--     has 3 or more letters or digits in a row (what the trigram index needs).
--   * Soft-deleted rows never come back.
-- Returns {"total": <rows matching>, "items": [<the page, ordered by postal code, neighborhood>]}.
--
-- The statement is built per call with only the conditions needed and run with EXECUTE, so the
-- planner sees constants and picks the GIN and trigram indexes. User text enters it only as
-- literals written by format's %L: tsquery text from search_prefix_terms, and LIKE patterns with
-- \, % and _ escaped.
create function public.search_address(
  p_cp text default null,
  p_colonia text default null,
  p_estado text default null,
  p_municipio text default null,
  p_limit integer default 50,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  empty_page constant jsonb := jsonb_build_object('total', 0, 'items', '[]'::jsonb);
  filters constant text[][] := array[
    -- value, tsvector column, text expression for the inside-text match (null: prefix only)
    array[p_cp, 'a.postal_code_ts', null],
    array[p_colonia, 'a.neighborhood_ts', 'public.f_unaccent(a.neighborhood)'],
    array[p_estado, 'a.state_ts', null],
    array[p_municipio, 'a.municipality_ts', 'public.f_unaccent(a.municipality)']
  ];
  conditions text[] := '{}';
  prefix_only text[];
  searchable boolean;
  word text;
  terms text;
  i integer;
  result jsonb;
begin
  for i in 1 .. array_length(filters, 1) loop
    continue when filters[i][1] is null or filters[i][1] !~ '\S';

    prefix_only := '{}';
    searchable := false;
    for word in
      select distinct w
      from regexp_split_to_table(lower(public.f_unaccent(filters[i][1])), '\s+') as w
      where w <> ''
    loop
      terms := public.search_prefix_terms(word);
      continue when terms is null;
      searchable := true;

      if filters[i][3] is not null and word ~ '[a-z0-9]{3}' then
        conditions := conditions || format(
          '(%s @@ %L::tsquery or %s ilike %L)',
          filters[i][2],
          terms,
          filters[i][3],
          '%' || replace(replace(replace(word, '\', '\\'), '%', '\%'), '_', '\_') || '%'
        );
      else
        prefix_only := prefix_only || terms;
      end if;
    end loop;

    if not searchable then
      return empty_page;
    end if;

    -- Prefix-only words of one filter go in a single tsquery: one index scan for all of them.
    if cardinality(prefix_only) > 0 then
      conditions := conditions || format(
        '%s @@ %L::tsquery', filters[i][2], array_to_string(prefix_only, ' & ')
      );
    end if;
  end loop;

  if cardinality(conditions) = 0 then
    return empty_page;
  end if;

  execute format(
    $query$
      with matched as materialized (
        select a.id, a.postal_code, a.neighborhood
        from public.address a
        where a.deleted_at is null and %s
      ),
      page as (
        select m.id, m.postal_code, m.neighborhood
        from matched m
        order by m.postal_code, m.neighborhood, m.id
        limit $1 offset $2
      )
      select jsonb_build_object(
        'total', (select count(*) from matched),
        'items', coalesce(
          (
            select jsonb_agg(
              jsonb_build_object(
                'postal_code', a.postal_code,
                'neighborhood', a.neighborhood,
                'neighborhood_type', a.neighborhood_type,
                'zone', a.zone,
                'municipality', a.municipality,
                'city', a.city,
                'state', a.state,
                'state_code', a.state_code
              )
              order by p.postal_code, p.neighborhood, p.id
            )
            from page p
            join public.address a on a.id = p.id
          ),
          '[]'::jsonb
        )
      )
    $query$,
    array_to_string(conditions, ' and ')
  )
  into result
  using greatest(least(coalesce(p_limit, 50), 500), 1), greatest(coalesce(p_offset, 0), 0);

  return result;
end;
$$;

-- Only the Worker's server-side connection runs the search.
revoke execute on function public.search_prefix_terms(text) from public, anon, authenticated;
revoke execute on function public.search_address(text, text, text, text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.search_prefix_terms(text) to service_role;
grant execute on function public.search_address(text, text, text, text, integer, integer)
  to service_role;
