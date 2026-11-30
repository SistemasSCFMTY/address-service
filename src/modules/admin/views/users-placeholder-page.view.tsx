import { Layout } from "./layout.view";

/** Stands in for the Usuarios screen until its phase replaces it. */
export function UsersPlaceholderPage() {
  return (
    <Layout title="Usuarios" signedIn>
      <h1>Usuarios</h1>
      <p class="muted">Esta sección estará disponible próximamente.</p>
    </Layout>
  );
}
