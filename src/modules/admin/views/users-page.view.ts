import { html } from "hono/html";
import type { UserListItem } from "../../users/dtos/user.dto";
import type { Html } from "../types/html.types";
import { layout } from "./layout.view";
import { usersTable } from "./users-table.view";

type UsersPageProps = {
  users: UserListItem[];
  /** What the last action did, when it went well. */
  notice?: string;
  /** Why the last action was not carried out. */
  error?: string;
};

/** The Usuarios screen: every user with their applications and the key of each environment. */
export function usersPage({ users, notice, error }: UsersPageProps): Html {
  return layout({
    title: "Usuarios",
    signedIn: true,
    wide: true,
    content: html`<div class="page-head">
        <h1>Usuarios</h1>
        <a class="button" href="/admin/users/new">Registrar usuario</a>
      </div>
      ${notice && html`<p class="notice" role="status">${notice}</p>`}
      ${error && html`<p class="alert" role="alert">${error}</p>`}
      ${
        users.length === 0
          ? html`<p class="card muted">
              Aún no hay usuarios registrados. Registre al primero para emitir su clave de API.
            </p>`
          : usersTable(users)
      }`,
  });
}
