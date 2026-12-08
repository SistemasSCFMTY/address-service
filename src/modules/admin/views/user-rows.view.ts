import { html } from "hono/html";
import type { ApplicationKeyState } from "../../applications/dtos/application.dto";
import type { UserListItem } from "../../users/dtos/user.dto";
import { TIER_HINTS, TIER_LABELS } from "../constants/tier-labels";
import type { Html } from "../types/html.types";
import { fullName } from "../utils/format";
import { applicationCell } from "./application-cell.view";
import { keyCells } from "./key-cells.view";

/**
 * One user's block of the list: a row per environment of each application. An application
 * without keys still gets a row, and so does a user without applications.
 */
export function userRows(user: UserListItem): Html {
  const rows = user.applications.flatMap((application) => {
    const keyStates: (ApplicationKeyState | null)[] =
      application.keys.length > 0 ? application.keys : [null];
    return keyStates.map((keyState, index) => ({ application, keyState, first: index === 0 }));
  });
  const span = Math.max(rows.length, 1);
  const userCells = html`<th scope="rowgroup" rowspan="${span}">
      ${fullName(user)}
      ${user.businessName && html`<span class="detail">${user.businessName}</span>`}
      <span class="detail">${user.email}</span>
    </th>
    <td rowspan="${span}" data-label="Nivel">
      ${TIER_LABELS[user.tier]}
      <span class="detail">${TIER_HINTS[user.tier]}</span>
    </td>`;
  if (rows.length === 0) {
    return html`<tbody>
      <tr>
        ${userCells}
        <td colspan="4" class="muted">Sin aplicaciones</td>
      </tr>
    </tbody>`;
  }
  return html`<tbody>
    ${rows.map(
      ({ application, keyState, first }, index) =>
        html`<tr>
          ${index === 0 && userCells} ${first && applicationCell(application)}
          ${
            keyState
              ? keyCells({ application, keyState })
              : html`<td colspan="3" class="muted">Sin clave</td>`
          }
        </tr>`,
    )}
  </tbody>`;
}
