import { execFileSync } from "node:child_process";

/**
 * Gives the tests an empty catalogue without losing the one that is loaded.
 *
 * The import tests delete every `address` and `catalogue_import` row, and the search tests
 * count their own fixture rows, so both need the two tables to start empty. A local database
 * usually holds the real catalogue (about 160,000 rows that a running `wrangler dev` serves).
 * Before the first test, this copies whatever the two tables hold into the `parked_by_tests`
 * schema and empties them; after the last test it puts the rows back with their ids.
 *
 * If a run is killed before the rows are put back, the next run finds the schema, keeps it as
 * it is, and restores it when it ends. While the tests run, the catalogue is empty for
 * everyone using that database.
 *
 * The account tables are not parked: tests that create users delete only their own rows.
 *
 * The SQL goes through the Supabase CLI (`supabase db query`), which only talks to this
 * project's local stack. The tests refuse to run against any other database.
 */
const SUPABASE_CLI = "node_modules/.bin/supabase";

// The columns are read from the catalog, so a migration that adds one needs no change here.
// Generated columns are left out: they are computed again when a row goes back.
const STORED_COLUMNS = `
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position)
  from information_schema.columns
  where table_schema = 'public' and table_name = t and is_generated = 'NEVER'`;

const PARK = `
do $$
declare
  t text;
  cols text;
begin
  lock table public.address, public.catalogue_import in access exclusive mode;
  -- A schema left by a killed run already holds the real rows: the tables hold leftovers.
  if not exists (select 1 from pg_namespace where nspname = 'parked_by_tests') then
    create schema parked_by_tests;
    foreach t in array array['catalogue_import', 'address'] loop
      cols := (${STORED_COLUMNS});
      execute format('create table parked_by_tests.%I as select %s from public.%I', t, cols, t);
    end loop;
  end if;
  truncate public.address, public.catalogue_import;
end $$;`;

// The ids are identity columns: OVERRIDING keeps the parked ids. The truncate does not reset
// the sequences, so they are already past every id that goes back.
const RESTORE = `
do $$
declare
  t text;
  cols text;
begin
  if not exists (select 1 from pg_namespace where nspname = 'parked_by_tests') then
    return;
  end if;
  lock table public.address, public.catalogue_import in access exclusive mode;
  truncate public.address, public.catalogue_import;
  foreach t in array array['catalogue_import', 'address'] loop
    cols := (${STORED_COLUMNS});
    execute format(
      'insert into public.%I (%s) overriding system value select %s from parked_by_tests.%I',
      t, cols, cols, t
    );
  end loop;
  drop schema parked_by_tests cascade;
end $$;`;

function supabase(...args: string[]): string {
  try {
    return execFileSync(SUPABASE_CLI, args, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (err) {
    const stderr = (err as { stderr?: string }).stderr?.trim();
    throw new Error(`\`supabase ${args[0]} ${args[1]}\` failed${stderr ? `: ${stderr}` : "."}`, {
      cause: err,
    });
  }
}

const origin = (url: string) => new URL(url).origin.replace("//localhost", "//127.0.0.1");

export default function setup(): () => void {
  const testUrl = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
  let localUrl: string;
  try {
    localUrl = (JSON.parse(supabase("status", "-o", "json")) as { API_URL: string }).API_URL;
  } catch (err) {
    throw new Error("The local database is not running. Start it with `npm run db:start`.", {
      cause: err,
    });
  }
  if (origin(testUrl) !== origin(localUrl)) {
    throw new Error(
      `The tests empty the catalogue tables, so they only run against this project's local ` +
        `database (${localUrl}). SUPABASE_URL is ${testUrl}.`,
    );
  }

  supabase("db", "query", PARK);
  return () => {
    supabase("db", "query", RESTORE);
    supabase("db", "query", "analyze public.address, public.catalogue_import");
  };
}
