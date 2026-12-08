import { html } from "hono/html";
import { USERS_PATH } from "../constants/admin-paths";
import type { Html } from "../types/html.types";
import { layout } from "./layout.view";

type KeyIssuedPageProps = {
  title: string;
  /** One sentence on what was just done. */
  summary: string;
  /** The clear key. This page is the only place it is ever shown. */
  apiKey: string;
  applicationHash: string;
  environment: string;
  version: number;
};

/**
 * Shows a new key, once. It is rendered straight from the POST that issued it: the key is in no
 * URL, cookie or stored page, and the admin area answers with `Cache-Control: no-store`.
 *
 * Nothing but the value goes inside the two `<code>` tags: a space there would be copied with it.
 */
export function keyIssuedPage(props: KeyIssuedPageProps): Html {
  return layout({
    title: props.title,
    signedIn: true,
    content: html`<h1>${props.title}</h1>
      <p class="lead">${props.summary}</p>
      <div class="card">
        <p class="warning" role="alert">
          <strong>Copie la clave ahora.</strong> Es la única vez que se muestra: el servicio no la
          guarda y no hay forma de recuperarla. Si la pierde, emita una nueva desde la lista de
          usuarios.
        </p>
        <dl class="credentials">
          <dt>Clave de API (versión ${props.version})</dt>
          <dd><code class="token secret">${props.apiKey}</code></dd>
          <dt>Entorno</dt>
          <dd>${props.environment}</dd>
          <dt>Hash de la aplicación</dt>
          <dd><code class="token secret">${props.applicationHash}</code></dd>
        </dl>
        <p class="hint">
          Cada solicitud al servicio debe enviar los dos valores: la clave en el encabezado
          <code>Authorization: Bearer</code> y el hash en el encabezado
          <code>X-Application-Hash</code>. El hash no es secreto y sigue visible en la lista de
          usuarios.
        </p>
      </div>
      <p><a href="${USERS_PATH}">Ya copié la clave: volver a usuarios</a></p>`,
  });
}
