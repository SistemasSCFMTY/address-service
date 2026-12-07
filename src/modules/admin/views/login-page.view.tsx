import { Layout } from "./layout.view";

type LoginPageProps = {
  /** Why the last attempt failed, if it did. */
  error?: string;
  /** The email typed in the last attempt, so it doesn't have to be typed again. */
  email?: string;
};

export function LoginPage({ error, email = "" }: LoginPageProps) {
  return (
    <Layout title="Iniciar sesión" narrow>
      <h1>Iniciar sesión</h1>
      <form method="post" action="/admin/login" class="card">
        {error && (
          <p class="alert" role="alert">
            {error}
          </p>
        )}
        <div class="field">
          <label for="email">Correo electrónico</label>
          <input
            id="email"
            name="email"
            type="email"
            value={email}
            autocomplete="username"
            maxlength={254}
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
            maxlength={256}
            required
          />
        </div>
        <button type="submit" class="block">
          Iniciar sesión
        </button>
      </form>
    </Layout>
  );
}
