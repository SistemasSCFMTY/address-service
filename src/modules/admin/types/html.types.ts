import type { html } from "hono/html";

/** Markup built with `html`: already escaped, so it can be placed inside another template. */
export type Html = ReturnType<typeof html>;
