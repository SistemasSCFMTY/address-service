import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { createDb } from "../src/modules/database/services/database.service";
import { testEnv } from "./env";

// Needs the local database: `npm run db:start`.
describe("database access", () => {
  const tables = ["address", "catalogue_import", "user", "admin_user", "application", "api_key"];

  it("reads every table with the service-role key", async () => {
    const db = createDb(testEnv);
    for (const table of tables) {
      const { error } = await db.from(table).select("id").limit(1);
      expect(error, table).toBeNull();
    }
  });

  it("gives nothing to a caller without the service-role key", async () => {
    // The CLI's public demo anon key.
    const anonKey =
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0";
    const anon = createClient(testEnv.SUPABASE_URL, anonKey, { auth: { persistSession: false } });
    const { error } = await anon
      .from("admin_user")
      .insert({ name: "x", email: "x@example.com", password_hash: "x" });
    expect(error).not.toBeNull();
    const { data } = await anon.from("admin_user").select("id");
    expect(data ?? []).toEqual([]);
  });
});
