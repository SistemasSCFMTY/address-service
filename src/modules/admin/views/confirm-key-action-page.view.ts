import { html } from "hono/html";
import type {
  ApplicationKeyState,
  ApplicationListItem,
} from "../../applications/dtos/application.dto";
import type { UserListItem } from "../../users/dtos/user.dto";
import { USERS_PATH } from "../constants/admin-paths";
import type { Html } from "../types/html.types";
import { fullName } from "../utils/format";
import { attribute } from "../utils/html-attribute";
import { reissuePath, revokePath } from "../utils/key-action-paths";
import { keyActionExplanation } from "./key-action-explanation.view";
import { layout } from "./layout.view";

type ConfirmKeyActionPageProps = {
  action: "revoke" | "reissue";
  user: UserListItem;
  application: ApplicationListItem;
  /** The latest key of the environment the action is for. */
  keyState: ApplicationKeyState;
};

/**
 * The step between the list and a change of key. Nothing changes until this form is posted.
 * The form carries the key version this page describes, so a stale or repeated post is refused.
 */
export function confirmKeyActionPage({
  action,
  user,
  application,
  keyState,
}: ConfirmKeyActionPageProps): Html {
  const revoke = action === "revoke";
  const title = revoke ? "Revocar la clave" : "Emitir una nueva clave";
  const { environment, version } = keyState;
  const hasActiveKey = keyState.status === "active";
  const formAction = revoke
    ? revokePath(application.id, environment)
    : reissuePath(application.id, environment);
  return layout({
    title,
    signedIn: true,
    content: html`<h1>${title}</h1>
      <div class="card form">
        <dl class="summary">
          <dt>Usuario</dt>
          <dd>${fullName(user)} (${user.email})</dd>
          <dt>Aplicación</dt>
          <dd>${application.name}</dd>
          <dt>Hash de la aplicación</dt>
          <dd><code class="token">${application.hash}</code></dd>
          <dt>Entorno</dt>
          <dd>${environment}</dd>
          <dt>Clave actual</dt>
          <dd>Versión ${version}, ${hasActiveKey ? "activa" : "revocada"}</dd>
        </dl>
        ${keyActionExplanation({ action, version, hasActiveKey })}
        <form method="post" action="${formAction}">
          <input type="hidden" name="version" value="${version}" />
          <div class="actions">
            <button type="submit" ${attribute("class", revoke ? "danger" : undefined)}>
              ${revoke ? "Sí, revocar la clave" : "Sí, emitir nueva clave"}
            </button>
            <a href="${USERS_PATH}">Cancelar</a>
          </div>
        </form>
      </div>`,
  });
}
