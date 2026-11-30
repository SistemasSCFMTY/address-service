import type { ApplicationListItem } from "../../applications/dtos/application.dto";
import type { UserListItem } from "../../users/dtos/user.dto";
import { fullName } from "../utils/format";
import { reissuePath, revokePath } from "../utils/key-action-paths";
import { Layout } from "./layout.view";

type ConfirmKeyActionPageProps = {
  action: "revoke" | "reissue";
  user: UserListItem;
  application: ApplicationListItem;
};

/**
 * The step between the list and a change of key. Nothing changes until this form is posted.
 * The form carries the key version this page describes, so a stale or repeated post is refused.
 */
export function ConfirmKeyActionPage({ action, user, application }: ConfirmKeyActionPageProps) {
  const revoke = action === "revoke";
  const title = revoke ? "Revocar la clave" : "Emitir una nueva clave";
  const version = application.key?.version ?? 0;
  const hasActiveKey = application.key?.status === "active";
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
          <dt>Clave actual</dt>
          <dd>
            {application.key
              ? `Versión ${version}, ${hasActiveKey ? "activa" : "revocada"}`
              : "Sin clave"}
          </dd>
        </dl>
        {revoke ? (
          <p>
            Al revocar la clave, la aplicación deja de tener acceso al servicio de inmediato y no lo
            recupera hasta que usted emita una nueva clave. Esta acción no se puede deshacer.
          </p>
        ) : hasActiveKey ? (
          <p>
            Se emitirá la versión {version + 1} y la clave actual dejará de funcionar de inmediato.
            La aplicación no tendrá acceso al servicio hasta que use la nueva clave. Esta acción no
            se puede deshacer.
          </p>
        ) : (
          <p>
            Se emitirá la versión {version + 1}. La aplicación recuperará el acceso al servicio
            cuando use la nueva clave.
          </p>
        )}
        {!revoke && <p>La nueva clave se muestra una sola vez, en la página siguiente.</p>}
        <form
          method="post"
          action={revoke ? revokePath(application.id) : reissuePath(application.id)}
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
