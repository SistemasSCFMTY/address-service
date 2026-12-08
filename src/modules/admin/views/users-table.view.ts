import { html } from "hono/html";
import type { UserListItem } from "../../users/dtos/user.dto";
import type { Html } from "../types/html.types";
import { userRows } from "./user-rows.view";

/** The table of users. It scrolls sideways on a narrow screen, so the region takes focus. */
export function usersTable(users: UserListItem[]): Html {
  return html`<div class="table-wrap" role="region" aria-labelledby="users-caption" tabindex="0">
    <table>
      <caption id="users-caption" class="visually-hidden">
        Usuarios registrados, sus aplicaciones y la clave de cada entorno
      </caption>
      <thead>
        <tr>
          <th scope="col">Usuario</th>
          <th scope="col">Nivel</th>
          <th scope="col">Aplicación y hash</th>
          <th scope="col">Entorno</th>
          <th scope="col">Clave</th>
          <th scope="col">Acciones</th>
        </tr>
      </thead>
      ${users.map(userRows)}
    </table>
  </div>`;
}
