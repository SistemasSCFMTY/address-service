import { env } from "cloudflare:workers";
import type { Bindings } from "../src/modules/config/types/config.types";

/** Bindings for tests: the values set in vitest.config.ts. */
export const testEnv = env as unknown as Bindings;
