/** Secrets the Worker reads at runtime. Bindings declared in wrangler.jsonc come from `Env`. */
export type Secrets = {
  SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  IMPORT_TOKEN: string;
  SESSION_SECRET: string;
};

export type Bindings = Env & Secrets;

/** Hono generics shared by every route. Modules extend `Variables` as they need. */
export type AppEnv = { Bindings: Bindings };
