import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

// Defaults are the Supabase CLI's local stack (`npm run db:start`). The key is the CLI's
// public demo service-role key, the same on every machine; it opens nothing but a local database.
const LOCAL_SERVICE_ROLE_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU";

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: "./wrangler.jsonc" },
      miniflare: {
        bindings: {
          SUPABASE_URL: process.env.SUPABASE_URL ?? "http://127.0.0.1:54321",
          SUPABASE_SERVICE_ROLE_KEY:
            process.env.SUPABASE_SERVICE_ROLE_KEY ?? LOCAL_SERVICE_ROLE_KEY,
          IMPORT_TOKEN: "test-import-token",
          SESSION_SECRET: "test-session-secret-test-session-secret",
        },
      },
    }),
  ],
  test: {
    // Every file shares one database, and the import tests empty the catalogue tables that
    // the search tests seed: files run one after another.
    fileParallelism: false,
    // Sets the loaded catalogue aside for the run and puts it back afterwards.
    globalSetup: ["./test/global-setup.ts"],
  },
});
