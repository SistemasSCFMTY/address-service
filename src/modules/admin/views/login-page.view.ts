import { html } from "hono/html";
import { LOGIN_PATH } from "../../admin-users/constants/session";
import {
  MAX_EMAIL_LENGTH,
  MAX_PASSWORD_LENGTH,
} from "../../admin-users/constants/credential-limits";
import type { Html } from "../types/html.types";
import { layout } from "./layout.view";

type LoginPageProps = {
  /** Why the last attempt failed, if it did. */
  error?: string;
  /** The email typed in the last attempt, so it doesn't have to be typed again. */
  email?: string;
};

export function loginPage({ error, email = "" }: LoginPageProps = {}): Html {
  return layout({
    title: "Iniciar sesión",
    narrow: true,
    content: html`<h1>Iniciar sesión</h1>
      <form method="post" action="${LOGIN_PATH}" class="card">
        ${error && html`<p class="alert" role="alert">${error}</p>`}
        <div class="field">
          <label for="email">Correo electrónico</label>
          <input
            id="email"
            name="email"
            type="email"
            value="${email}"
            autocomplete="username"
            maxlength="${MAX_EMAIL_LENGTH}"
            required
            autofocus
          />
        </div>
        <div class="field">
          <label for="password">Contraseña</label>
          <input
            id="password"
            name="password"
            type="password"
            autocomplete="current-password"
            maxlength="${MAX_PASSWORD_LENGTH}"
            required
          />
        </div>
        <button type="submit" class="block">Iniciar sesión</button>
      </form>`,
  });
}
