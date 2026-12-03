import type {
  ApplicationKeyState,
  ApplicationListItem,
} from "../../applications/dtos/application.dto";
import type { UserListItem } from "../../users/dtos/user.dto";
import { fullName } from "../utils/format";
import { reissuePath, revokePath } from "../utils/key-action-paths";
import { Layout } from "./layout.view";

type ConfirmKeyActionPageProps = {
  action: "revoke" | "reissue";
  user: UserListItem;
  application: ApplicationListItem;
  /** The latest key of the environment the action is for. */
  keyState: ApplicationKeyState;
};

/**
 * The step between the list and a change of key. Nothing changes until this form is posted.
 * The form carries the key version this page describes, so a stale or repeated post is refused.
 */
export function ConfirmKeyActionPage({
  action,
  user,
  application,
  keyState,
}: ConfirmKeyActionPageProps) {
  const revoke = action === "revoke";
  const title = revoke ? "Revocar la clave" : "Emitir una nueva clave";
  const { environment, version } = keyState;
  const hasActiveKey = keyState.status === "active";
  return (
    <Layout title={title} signedIn>
      <h1>{title}</h1>
      <div class="card form">
        <dl class="summary">
          <dt>Usuario</dt>
          <dd>
            {fullName(user)} ({user.email})
          </dd>
          <dt>Aplicación</dt>
          <dd>{application.name}</dd>
          <dt>Hash de la aplicación</dt>
          <dd>
            <code class="token">{application.hash}</code>
          </dd>
          <dt>Entorno</dt>
          <dd>{environment}</dd>
          <dt>Clave actual</dt>
          <dd>{`Versión ${version}, ${hasActiveKey ? "activa" : "revocada"}`}</dd>
        </dl>
        {revoke ? (
          <p>
            Al revocar la clave, la aplicación deja de tener acceso al servicio desde este entorno
            de inmediato y no lo recupera hasta que usted emita una nueva clave. Las claves de sus
            demás entornos siguen funcionando. Esta acción no se puede deshacer.
          </p>
        ) : hasActiveKey ? (
          <p>
            Se emitirá la versión {version + 1} y la clave actual de este entorno dejará de
            funcionar de inmediato. La aplicación no tendrá acceso al servicio desde este entorno
            hasta que use la nueva clave. Esta acción no se puede deshacer.
          </p>
        ) : (
          <p>
            Se emitirá la versión {version + 1}. La aplicación recuperará el acceso al servicio
            desde este entorno cuando use la nueva clave.
          </p>
        )}
        {!revoke && <p>La nueva clave se muestra una sola vez, en la página siguiente.</p>}
        <form
          method="post"
          action={
            revoke
              ? revokePath(application.id, environment)
              : reissuePath(application.id, environment)
          }
        >
          <input type="hidden" name="version" value={String(version)} />
          <div class="actions">
            <button type="submit" class={revoke ? "danger" : undefined}>
              {revoke ? "Sí, revocar la clave" : "Sí, emitir nueva clave"}
            </button>
            <a href="/admin/users">Cancelar</a>
          </div>
        </form>
      </div>
    </Layout>
  );
}
