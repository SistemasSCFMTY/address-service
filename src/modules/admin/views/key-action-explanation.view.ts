import { html } from "hono/html";
import type { Html } from "../types/html.types";

type KeyActionExplanationProps = {
  action: "revoke" | "reissue";
  /** The version of the environment's latest key. */
  version: number;
  hasActiveKey: boolean;
};

/** What a change of key will do, said before the admin confirms it. */
export function keyActionExplanation({
  action,
  version,
  hasActiveKey,
}: KeyActionExplanationProps): Html {
  if (action === "revoke") {
    return html`<p>
      Al revocar la clave, la aplicación deja de tener acceso al servicio desde este entorno de
      inmediato y no lo recupera hasta que usted emita una nueva clave. Las claves de sus demás
      entornos siguen funcionando. Esta acción no se puede deshacer.
    </p>`;
  }
  const shownOnce = html`<p>La nueva clave se muestra una sola vez, en la página siguiente.</p>`;
  if (hasActiveKey) {
    return html`<p>
        Se emitirá la versión ${version + 1} y la clave actual de este entorno dejará de funcionar
        de inmediato. La aplicación no tendrá acceso al servicio desde este entorno hasta que use la
        nueva clave. Esta acción no se puede deshacer.
      </p>
      ${shownOnce}`;
  }
  return html`<p>
      Se emitirá la versión ${version + 1}. La aplicación recuperará el acceso al servicio desde
      este entorno cuando use la nueva clave.
    </p>
    ${shownOnce}`;
}
