import { html, raw } from "hono/html";
import type { Html } from "../types/html.types";

/**
 * One attribute for a tag, with its leading space, or nothing when it has no value:
 * `<input${attribute("maxlength", 50)}${attribute("required", true)} />`.
 * `true` writes the bare name. The name is written as it comes, so it must never be user text;
 * the value is escaped.
 */
export function attribute(name: string, value: string | number | boolean | undefined): Html | "" {
  if (value === undefined || value === false) return "";
  if (value === true) return raw(` ${name}`);
  return html` ${raw(name)}="${value}"`;
}
