import type { SupabaseClient } from "@supabase/supabase-js";

/** The server-side database client every repository takes. */
export type Db = SupabaseClient;
