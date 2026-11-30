import { html } from "hono/html";
import type { Child } from "hono/jsx";

type LayoutProps = {
  /** Shown in the browser tab, before the service's name. */
  title: string;
  /** True on screens behind the session: shows the navigation and the logout button. */
  signedIn?: boolean;
  /** A narrow column, for a single small form. */
  narrow?: boolean;
  /** A wide column, for a table. */
  wide?: boolean;
  children?: Child;
};

/** Page frame shared by every admin screen. */
export function Layout({
  title,
  signedIn = false,
  narrow = false,
  wide = false,
  children,
}: LayoutProps) {
  const page = (
    <html lang="es-MX">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="robots" content="noindex, nofollow" />
        <title>{title} · Servicio de direcciones</title>
        <link rel="stylesheet" href="/admin/assets/admin.css" />
      </head>
      <body>
        <a class="skip-link" href="#contenido">
          Ir al contenido
        </a>
        <header class="site-header">
          <p class="site-name">Servicio de direcciones · Administración</p>
          {signedIn && (
            <nav class="site-nav" aria-label="Principal">
              <a href="/admin/users">Usuarios</a>
              <form method="post" action="/admin/logout">
                <button type="submit" class="link">
                  Cerrar sesión
                </button>
              </form>
            </nav>
          )}
        </header>
        <main id="contenido" class={narrow ? "narrow" : wide ? "wide" : undefined}>
          {children}
        </main>
      </body>
    </html>
  );
  // JSX has no doctype; without one browsers render in quirks mode.
  return html`<!doctype html>${page}`;
}
