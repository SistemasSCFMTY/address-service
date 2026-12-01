import { createClient } from "@supabase/supabase-js";
import type { Bindings } from "../../config/types/config.types";
import type { Db } from "../types/database.types";

/** Server-side client. The service-role key bypasses RLS, so it never leaves the Worker. */
export function createDb(env: Pick<Bindings, "SUPABASE_URL" | "SUPABASE_SERVICE_ROLE_KEY">): Db {
  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
