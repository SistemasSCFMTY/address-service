import { html } from "hono/html";
import type { Html } from "../types/html.types";
import { attribute } from "../utils/html-attribute";

type TextFieldProps = {
  name: string;
  label: string;
  value: string;
  error?: string;
  hint?: string;
  type?: "text" | "email";
  maxlength: number;
  required?: boolean;
  autofocus?: boolean;
};

/** A labelled text input with its hint and its error, tied together for screen readers. */
export function textField({
  name,
  label,
  value,
  error,
  hint,
  type = "text",
  maxlength,
  required = false,
  autofocus = false,
}: TextFieldProps): Html {
  const describedBy = [hint && `${name}-hint`, error && `${name}-error`].filter(Boolean).join(" ");
  return html`<div class="field">
    <label for="${name}"
      >${label}${!required && html`<span class="optional"> (opcional)</span>`}</label
    >
    ${hint && html`<p class="hint" id="${name}-hint">${hint}</p>`}
    <input
      id="${name}"
      name="${name}"
      type="${type}"
      value="${value}"
      autocomplete="off"
      maxlength="${maxlength}"
      ${attribute("aria-invalid", error ? "true" : undefined)}
      ${attribute("aria-describedby", describedBy || undefined)}
      ${attribute("required", required)}
      ${attribute("autofocus", autofocus)}
    />
    ${error && html`<p class="field-error" id="${name}-error">${error}</p>`}
  </div>`;
}
