import { html } from "hono/html";
import { TIERS } from "../../users/constants/tiers";
import { TIER_HINTS, TIER_LABELS } from "../constants/tier-labels";
import type { Html } from "../types/html.types";
import { attribute } from "../utils/html-attribute";

type TierFieldsetProps = {
  /** The tier chosen so far; anything else leaves both options unchecked. */
  value: string;
  error?: string;
};

/** The «Nivel» choice of the registration form: one radio button per tier, with its hint. */
export function tierFieldset({ value, error }: TierFieldsetProps): Html {
  return html`<fieldset
    class="field"
    ${attribute("aria-invalid", error ? "true" : undefined)}
    ${attribute("aria-describedby", error ? "tier-error" : undefined)}
  >
    <legend>Nivel</legend>
    ${TIERS.map(
      (tier) =>
        html`<div class="choice">
          <input
            id="tier-${tier}"
            name="tier"
            type="radio"
            value="${tier}"
            aria-describedby="tier-${tier}-hint"
            required
            ${attribute("checked", value === tier)}
          />
          <label for="tier-${tier}">${TIER_LABELS[tier]} (${tier})</label>
          <p class="hint" id="tier-${tier}-hint">${TIER_HINTS[tier]}</p>
        </div>`,
    )}
    ${error && html`<p class="field-error" id="tier-error">${error}</p>`}
  </fieldset>`;
}
