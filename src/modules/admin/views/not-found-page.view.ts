import { html } from "hono/html";
import { USERS_PATH } from "../constants/admin-paths";
import type { Html } from "../types/html.types";
import { layout } from "./layout.view";

/** The 404 of the admin area, for a logged-in admin who follows an address that does not exist. */
export function notFoundPage(): Html {
  return layout({
    title: "Página no encontrada",
    signedIn: true,
    narrow: true,
    content: html`<h1>Página no encontrada</h1>
      <p>La página que busca no existe o cambió de dirección.</p>
      <p><a class="button" href="${USERS_PATH}">Volver a usuarios</a></p>`,
  });
}
