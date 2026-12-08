import { html } from "hono/html";
import type {
  ApplicationKeyState,
  ApplicationListItem,
} from "../../applications/dtos/application.dto";
import type { Html } from "../types/html.types";
import { formatDate } from "../utils/format";
import { reissuePath, revokePath } from "../utils/key-action-paths";

type KeyCellsProps = { application: ApplicationListItem; keyState: ApplicationKeyState };

/** The cells of one environment of an application: its name, its latest key and the actions. */
export function keyCells({ application, keyState }: KeyCellsProps): Html {
  const active = keyState.status === "active";
  // Several rows have the same two actions: the hidden text says which key each is for.
  const target = `${application.name}, entorno ${keyState.environment}`;
  return html`<td data-label="Entorno">${keyState.environment}</td>
    <td data-label="Clave">
      <span class="key-version">Versión ${keyState.version}</span>
      <span class="badge ${active ? "badge-active" : "badge-revoked"}"
        >${active ? "Activa" : "Revocada"}</span
      >
      <span class="detail">
        Emitida el <time datetime="${keyState.issuedAt}">${formatDate(keyState.issuedAt)}</time>
      </span>
      ${
        keyState.revokedAt &&
        html`<span class="detail">
          Revocada el
          <time datetime="${keyState.revokedAt}">${formatDate(keyState.revokedAt)}</time>
        </span>`
      }
    </td>
    <td data-label="Acciones">
      <div class="actions">
        <a class="button secondary" href="${reissuePath(application.id, keyState.environment)}"
          >Emitir nueva clave<span class="visually-hidden"> para ${target}</span></a
        >
        ${
          active &&
          html`<a class="button danger" href="${revokePath(application.id, keyState.environment)}"
            >Revocar<span class="visually-hidden"> la clave de ${target}</span></a
          >`
        }
      </div>
    </td>`;
}
