import type {
  ApplicationKeyState,
  ApplicationListItem,
} from "../../applications/dtos/application.dto";
import type { UserListItem } from "../../users/dtos/user.dto";
import { TIER_HINTS, TIER_LABELS } from "../constants/tier-labels";
import { formatDate, fullName } from "../utils/format";
import { newEnvironmentPath, reissuePath, revokePath } from "../utils/key-action-paths";
import { Layout } from "./layout.view";

type UsersPageProps = {
  users: UserListItem[];
  /** What the last action did, when it went well. */
  notice?: string;
  /** Why the last action was not carried out. */
  error?: string;
};

type KeyCellsProps = { application: ApplicationListItem; keyState: ApplicationKeyState };

/** The cells of one environment of an application: its name, its latest key and the actions. */
function KeyCells({ application, keyState }: KeyCellsProps) {
  const active = keyState.status === "active";
  // Several rows have the same two actions: the hidden text says which key each is for.
  const target = `${application.name}, entorno ${keyState.environment}`;
  return (
    <>
      <td data-label="Entorno">{keyState.environment}</td>
      <td data-label="Clave">
        <span class="key-version">Versión {keyState.version}</span>{" "}
        <span class={active ? "badge badge-active" : "badge badge-revoked"}>
          {active ? "Activa" : "Revocada"}
        </span>
        <span class="detail">
          Emitida el <time datetime={keyState.issuedAt}>{formatDate(keyState.issuedAt)}</time>
        </span>
        {keyState.revokedAt && (
          <span class="detail">
            Revocada el <time datetime={keyState.revokedAt}>{formatDate(keyState.revokedAt)}</time>
          </span>
        )}
      </td>
      <td data-label="Acciones">
        <div class="actions">
          <a class="button secondary" href={reissuePath(application.id, keyState.environment)}>
            Emitir nueva clave<span class="visually-hidden"> para {target}</span>
          </a>
          {active && (
            <a class="button danger" href={revokePath(application.id, keyState.environment)}>
              Revocar<span class="visually-hidden"> la clave de {target}</span>
            </a>
          )}
        </div>
      </td>
    </>
  );
}

function ApplicationCell({ application }: { application: ApplicationListItem }) {
  return (
    <td rowspan={Math.max(application.keys.length, 1)} data-label="Aplicación y hash">
      {application.name}
      <code class="detail token">{application.hash}</code>
      <a class="detail" href={newEnvironmentPath(application.id)}>
        Agregar entorno<span class="visually-hidden"> a {application.name}</span>
      </a>
    </td>
  );
}

function UserRows({ user }: { user: UserListItem }) {
  // One row per environment of each application; an application without keys still gets one.
  const rows = user.applications.flatMap((application) => {
    const keyStates: (ApplicationKeyState | null)[] =
      application.keys.length > 0 ? application.keys : [null];
    return keyStates.map((keyState, index) => ({ application, keyState, first: index === 0 }));
  });
  const span = Math.max(rows.length, 1);
  const userCells = (
    <>
      <th scope="rowgroup" rowspan={span}>
        {fullName(user)}
        {user.businessName && <span class="detail">{user.businessName}</span>}
        <span class="detail">{user.email}</span>
      </th>
      <td rowspan={span} data-label="Nivel">
        {TIER_LABELS[user.tier]}
        <span class="detail">{TIER_HINTS[user.tier]}</span>
      </td>
    </>
  );
  if (rows.length === 0) {
    return (
      <tbody>
        <tr>
          {userCells}
          <td colspan={4} class="muted">
            Sin aplicaciones
          </td>
        </tr>
      </tbody>
    );
  }
  return (
    <tbody>
      {rows.map(({ application, keyState, first }, index) => (
        <tr>
          {index === 0 && userCells}
          {first && <ApplicationCell application={application} />}
          {keyState ? (
            <KeyCells application={application} keyState={keyState} />
          ) : (
            <td colspan={3} class="muted">
              Sin clave
            </td>
          )}
        </tr>
      ))}
    </tbody>
  );
}

/** The Usuarios screen: every user with their applications and the key of each environment. */
export function UsersPage({ users, notice, error }: UsersPageProps) {
  return (
    <Layout title="Usuarios" signedIn wide>
      <div class="page-head">
        <h1>Usuarios</h1>
        <a class="button" href="/admin/users/new">
          Registrar usuario
        </a>
      </div>
      {notice && (
        <p class="notice" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p class="alert" role="alert">
          {error}
        </p>
      )}
      {users.length === 0 ? (
        <p class="card muted">
          Aún no hay usuarios registrados. Registre al primero para emitir su clave de API.
        </p>
      ) : (
        <div class="table-wrap" role="region" aria-labelledby="users-caption" tabindex={0}>
          <table>
            <caption id="users-caption" class="visually-hidden">
              Usuarios registrados, sus aplicaciones y la clave de cada entorno
            </caption>
            <thead>
              <tr>
                <th scope="col">Usuario</th>
                <th scope="col">Nivel</th>
                <th scope="col">Aplicación y hash</th>
                <th scope="col">Entorno</th>
                <th scope="col">Clave</th>
                <th scope="col">Acciones</th>
              </tr>
            </thead>
            {users.map((user) => (
              <UserRows user={user} />
            ))}
          </table>
        </div>
      )}
    </Layout>
  );
}
