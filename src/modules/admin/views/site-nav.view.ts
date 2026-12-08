import { html } from "hono/html";
import { USERS_PATH } from "../constants/admin-paths";
import type { Html } from "../types/html.types";

/** The navigation of the screens behind the session, with the logout button. */
export function siteNav(): Html {
  return html`<nav class="site-nav" aria-label="Principal">
    <a href="${USERS_PATH}">Usuarios</a>
    <form method="post" action="/admin/logout">
      <button type="submit" class="link">Cerrar sesión</button>
    </form>
  </nav>`;
}
