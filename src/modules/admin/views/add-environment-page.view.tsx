import { ENVIRONMENT_MAX_LENGTH } from "../../api-keys/constants/environment";
import type { ApplicationListItem } from "../../applications/dtos/application.dto";
import type { UserListItem } from "../../users/dtos/user.dto";
import { ENVIRONMENT_HINT } from "../constants/environment-hint";
import { fullName } from "../utils/format";
import { environmentsPath } from "../utils/key-action-paths";
import { Layout } from "./layout.view";
import { TextField } from "./text-field.view";

type AddEnvironmentPageProps = {
  user: UserListItem;
  application: ApplicationListItem;
  /** What was typed, when the form comes back with an error. */
  value?: string;
  error?: string;
};

/** The form that issues an application's first key for one more environment. */
export function AddEnvironmentPage({
  user,
  application,
  value = "",
  error,
}: AddEnvironmentPageProps) {
  return (
    <Layout title="Agregar entorno" signedIn>
      <p>
        <a href="/admin/users">Volver a usuarios</a>
      </p>
      <h1>Agregar entorno</h1>
      <p class="lead">
        Se emitirá una clave para el nuevo entorno. Las claves de los demás entornos de la
        aplicación siguen funcionando. La clave se muestra una sola vez, en la página siguiente.
      </p>
      <form method="post" action={environmentsPath(application.id)} class="card form">
        <dl class="summary">
          <dt>Usuario</dt>
          <dd>
            {fullName(user)} ({user.email})
          </dd>
          <dt>Aplicación</dt>
          <dd>{application.name}</dd>
          <dt>Entornos con clave</dt>
          <dd>
            {application.keys.length > 0
              ? application.keys.map((key) => key.environment).join(", ")
              : "Ninguno"}
          </dd>
        </dl>
        <TextField
          name="environment"
          label="Entorno"
          hint={ENVIRONMENT_HINT}
          value={value}
          error={error}
          maxlength={ENVIRONMENT_MAX_LENGTH}
          required
          autofocus
        />
        <div class="actions">
          <button type="submit">Emitir clave</button>
          <a href="/admin/users">Cancelar</a>
        </div>
      </form>
    </Layout>
  );
}
