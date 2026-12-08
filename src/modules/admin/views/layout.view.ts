import { html } from "hono/html";
import type { Html } from "../types/html.types";
import { attribute } from "../utils/html-attribute";
import { siteNav } from "./site-nav.view";

type LayoutProps = {
  /** Shown in the browser tab, before the service's name. */
  title: string;
  /** True on screens behind the session: shows the navigation and the logout button. */
  signedIn?: boolean;
  /** A narrow column, for a single small form. */
  narrow?: boolean;
  /** A wide column, for a table. */
  wide?: boolean;
  /** The page's own markup, placed inside `<main>`. */
  content: Html;
};

/** Page frame shared by every admin screen. */
export function layout({
  title,
  signedIn = false,
  narrow = false,
  wide = false,
  content,
}: LayoutProps): Html {
  const width = narrow ? "narrow" : wide ? "wide" : undefined;
  return html`<!doctype html>
    <html lang="es-MX">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="robots" content="noindex, nofollow" />
        <title>${title} · Servicio de direcciones</title>
        <link rel="stylesheet" href="/admin/assets/admin.css" />
      </head>
      <body>
        <a class="skip-link" href="#contenido">Ir al contenido</a>
        <header class="site-header">
          <p class="site-name">Servicio de direcciones · Administración</p>
          ${signedIn && siteNav()}
        </header>
        <main id="contenido" ${attribute("class", width)}>${content}</main>
      </body>
    </html>`;
}
