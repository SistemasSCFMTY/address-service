import { html } from "hono/html";
import { LOGIN_PATH } from "../../admin-users/constants/session";
import type { Html } from "../types/html.types";
import { layout } from "./layout.view";

export function errorPage({ title, message }: { title: string; message: string }): Html {
  return layout({
    title,
    narrow: true,
    content: html`<h1>${title}</h1>
      <p>${message}</p>
      <p><a href="${LOGIN_PATH}">Ir al inicio de sesión</a></p>`,
  });
}
