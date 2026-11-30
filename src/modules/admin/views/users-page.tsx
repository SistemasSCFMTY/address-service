import type { ApplicationListItem } from "../../applications/dtos/application-dtos";
import type { UserListItem } from "../../users/dtos/user-dtos";
import { formatDate, fullName, TIER_HINTS, TIER_LABELS } from "./format";
import { Layout } from "./layout.view";

type UsersPageProps = {
  users: UserListItem[];
  /** What the last action did, when it went well. */
  notice?: string;
  /** Why the last action was not carried out. */
  error?: string;
};

export const reissuePath = (applicationId: string) =>
  `/admin/applications/${applicationId}/reissue`;
export const revokePath = (applicationId: string) => `/admin/applications/${applicationId}/revoke`;

function KeyState({ application }: { application: ApplicationListItem }) {
  const key = application.key;
  if (!key) return <span class="muted">Sin clave</span>;
  const active = key.status === "active";
  return (
    <>
      <span class="key-version">Versión {key.version}</span>{" "}
      <span class={active ? "badge badge-active" : "badge badge-revoked"}>
        {active ? "Activa" : "Revocada"}
      </span>
      <span class="detail">
        Emitida el <time datetime={key.issuedAt}>{formatDate(key.issuedAt)}</time>
      </span>
      {key.revokedAt && (
        <span class="detail">
          Revocada el <time datetime={key.revokedAt}>{formatDate(key.revokedAt)}</time>
        </span>
      )}
    </>
  );
}

function ApplicationCells({ application }: { application: ApplicationListItem }) {
  // Several rows have the same two actions: the hidden text says which application each is for.
  const reissueTarget = <span class="visually-hidden"> para {application.name}</span>;
  const revokeTarget = <span class="visually-hidden"> la clave de {application.name}</span>;
  return (
    <>
      <td data-label="Aplicación y hash">
        {application.name}
        <code class="detail token">{application.hash}</code>
      </td>
      <td data-label="Clave">
        <KeyState application={application} />
      </td>
      <td data-label="Acciones">
        <div class="actions">
          <a class="button secondary" href={reissuePath(application.id)}>
            Emitir nueva clave{reissueTarget}
          </a>
          {application.key?.status === "active" && (
            <a class="button danger" href={revokePath(application.id)}>
              Revocar{revokeTarget}
            </a>
          )}
        </div>
      </td>
    </>
  );
}

function UserRows({ user }: { user: UserListItem }) {
  const [first, ...rest] = user.applications;
  const span = Math.max(user.applications.length, 1);
  return (
    <tbody>
      <tr>
        <th scope="rowgroup" rowspan={span}>
          {fullName(user)}
          {user.businessName && <span class="detail">{user.businessName}</span>}
          <span class="detail">{user.email}</span>
        </th>
        <td rowspan={span} data-label="Nivel">
          {TIER_LABELS[user.tier]}
          <span class="detail">{TIER_HINTS[user.tier]}</span>
        </td>
        {first ? (
          <ApplicationCells application={first} />
        ) : (
          <td colspan={3} class="muted">
            Sin aplicaciones
          </td>
        )}
      </tr>
      {rest.map((application) => (
        <tr>
          <ApplicationCells application={application} />
        </tr>
      ))}
    </tbody>
  );
}

/** The Usuarios screen: every user with their applications and the state of each key. */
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
              Usuarios registrados, sus aplicaciones y el estado de cada clave
            </caption>
            <thead>
              <tr>
                <th scope="col">Usuario</th>
                <th scope="col">Nivel</th>
                <th scope="col">Aplicación y hash</th>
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
