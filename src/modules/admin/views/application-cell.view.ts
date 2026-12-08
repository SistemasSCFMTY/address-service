import { html } from "hono/html";
import type { ApplicationListItem } from "../../applications/dtos/application.dto";
import type { Html } from "../types/html.types";
import { newEnvironmentPath } from "../utils/key-action-paths";

/** The cell of one application, spanning the rows of its environments. */
export function applicationCell(application: ApplicationListItem): Html {
  return html`<td rowspan="${Math.max(application.keys.length, 1)}" data-label="Aplicación y hash">
    ${application.name}
    <code class="detail token">${application.hash}</code>
    <a class="detail" href="${newEnvironmentPath(application.id)}"
      >Agregar entorno<span class="visually-hidden"> a ${application.name}</span></a
    >
  </td>`;
}
