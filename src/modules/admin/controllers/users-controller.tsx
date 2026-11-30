import { Hono, type Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { createDb } from "../../database/services/database.service";
import { AppError } from "../../http-errors";
import type { AdminEnv } from "../../admin-users/types/session.types";
import { reissueApiKey, revokeApiKey } from "../../api-keys/services/api-key-service";
import type { ApplicationListItem } from "../../applications/dtos/application-dtos";
import type { UserListItem } from "../../users/dtos/user-dtos";
import { listUsers, registerUser } from "../../users/services/user-service";
import { validateRegisterUser } from "../../users/validators/register-user-validator";
import { ConfirmKeyActionPage } from "../views/confirm-key-action-page";
import { fullName } from "../views/format";
import { KeyIssuedPage } from "../views/key-issued-page";
import {
  EMPTY_REGISTER_USER_FORM,
  RegisterUserPage,
  type RegisterUserFormValues,
} from "../views/register-user-page";
import { UsersPage } from "../views/users-page";

const USERS_PATH = "/admin/users";

/** Messages the list shows after a redirect, by the code in `?aviso=`. Never anything secret. */
const NOTICES: Record<string, string> = {
  "clave-revocada":
    "Se revocó la clave. La aplicación no tendrá acceso al servicio hasta que usted emita una nueva.",
};

const APPLICATION_NOT_FOUND =
  "La aplicación no existe o fue eliminada. No se realizó ningún cambio; revise la lista.";
const NO_ACTIVE_KEY =
  "La aplicación no tiene una clave activa, así que no hay nada que revocar. Si necesita devolverle el acceso, emita una nueva clave.";
const KEY_CHANGED =
  "La clave de esta aplicación cambió después de que usted abrió la página de confirmación. No se realizó ningún cambio; revise la lista e intente de nuevo.";

/** The Spanish message for the errors the key services throw; null for anything else. */
function keyErrorMessage(err: unknown): { message: string; status: ContentfulStatusCode } | null {
  if (!(err instanceof AppError)) return null;
  if (err.codigo === "aplicacion_no_encontrada") {
    return { message: APPLICATION_NOT_FOUND, status: 404 };
  }
  if (err.codigo === "sin_clave_activa") return { message: NO_ACTIVE_KEY, status: 409 };
  return null;
}

type Found = { user: UserListItem; application: ApplicationListItem };

function findApplication(users: UserListItem[], applicationId: string): Found | null {
  for (const user of users) {
    const application = user.applications.find((item) => item.id === applicationId);
    if (application) return { user, application };
  }
  return null;
}

/** True when the posted confirmation was made for the key the application has right now. */
function confirmsCurrentKey(form: Record<string, unknown>, application: ApplicationListItem) {
  return form.version === String(application.key?.version ?? 0);
}

const formText = (value: unknown) => (typeof value === "string" ? value : "");

/** The Usuarios screen and its actions. Mounted under /admin, behind the session guard. */
export function usersRoutes() {
  const routes = new Hono<AdminEnv>();

  /** The list with the reason an action was not carried out. */
  const refuse = (
    c: Context<AdminEnv>,
    users: UserListItem[],
    message: string,
    status: ContentfulStatusCode,
  ) => c.html(<UsersPage users={users} error={message} />, status);

  routes.get("/users", async (c) => {
    const users = await listUsers(createDb(c.env));
    return c.html(<UsersPage users={users} notice={NOTICES[c.req.query("aviso") ?? ""]} />);
  });

  routes.get("/users/new", (c) => c.html(<RegisterUserPage />));

  routes.post("/users", async (c) => {
    const form = await c.req.parseBody();
    const values = { ...EMPTY_REGISTER_USER_FORM };
    for (const name of Object.keys(values) as (keyof RegisterUserFormValues)[]) {
      values[name] = formText(form[name]);
    }

    const validation = validateRegisterUser(values);
    if (!validation.ok) {
      return c.html(<RegisterUserPage values={values} errors={validation.fieldErrors} />, 400);
    }

    let registered;
    try {
      registered = await registerUser(createDb(c.env), values, c.get("adminId"));
    } catch (err) {
      if (err instanceof AppError && err.codigo === "correo_duplicado") {
        return c.html(<RegisterUserPage values={values} errors={{ email: err.message }} />, 409);
      }
      throw err;
    }

    // Rendered here, not after a redirect: the key must not travel in a URL or a cookie.
    // Reloading this page posts the same email again, which is refused as a duplicate.
    const { user, application, apiKey, key } = registered;
    return c.html(
      <KeyIssuedPage
        title="Usuario registrado"
        summary={`Se registró a ${fullName(user)} y se emitió la primera clave de la aplicación «${application.name}».`}
        apiKey={key}
        applicationHash={application.hash}
        version={apiKey.version}
      />,
      201,
    );
  });

  for (const action of ["revoke", "reissue"] as const) {
    // The confirmation step: reads only.
    routes.get(`/applications/:id/${action}`, async (c) => {
      const users = await listUsers(createDb(c.env));
      const found = findApplication(users, c.req.param("id"));
      if (!found) return refuse(c, users, APPLICATION_NOT_FOUND, 404);
      if (action === "revoke" && found.application.key?.status !== "active") {
        return refuse(c, users, NO_ACTIVE_KEY, 409);
      }
      return c.html(<ConfirmKeyActionPage action={action} {...found} />);
    });
  }

  routes.post("/applications/:id/revoke", async (c) => {
    const db = createDb(c.env);
    const applicationId = c.req.param("id");
    const users = await listUsers(db);
    const found = findApplication(users, applicationId);
    if (!found) return refuse(c, users, APPLICATION_NOT_FOUND, 404);
    if (found.application.key?.status !== "active") return refuse(c, users, NO_ACTIVE_KEY, 409);
    if (!confirmsCurrentKey(await c.req.parseBody(), found.application)) {
      return refuse(c, users, KEY_CHANGED, 409);
    }

    try {
      await revokeApiKey(db, applicationId, c.get("adminId"));
    } catch (err) {
      // Another admin got there between the check above and the call.
      const known = keyErrorMessage(err);
      if (!known) throw err;
      return refuse(c, await listUsers(db), known.message, known.status);
    }
    return c.redirect(`${USERS_PATH}?aviso=clave-revocada`, 303);
  });

  routes.post("/applications/:id/reissue", async (c) => {
    const db = createDb(c.env);
    const applicationId = c.req.param("id");
    const users = await listUsers(db);
    const found = findApplication(users, applicationId);
    if (!found) return refuse(c, users, APPLICATION_NOT_FOUND, 404);
    // Also what makes a reload of the page below harmless: by then the version has moved on,
    // so the repeated post is refused instead of issuing one more key.
    if (!confirmsCurrentKey(await c.req.parseBody(), found.application)) {
      return refuse(c, users, KEY_CHANGED, 409);
    }

    let issued;
    try {
      issued = await reissueApiKey(db, applicationId, c.get("adminId"));
    } catch (err) {
      const known = keyErrorMessage(err);
      if (!known) throw err;
      return refuse(c, await listUsers(db), known.message, known.status);
    }

    const { user, application } = found;
    const replaced =
      application.key?.status === "active"
        ? ` La versión ${application.key.version} quedó revocada y ya no funciona.`
        : "";
    // Rendered here, not after a redirect: the key must not travel in a URL or a cookie.
    return c.html(
      <KeyIssuedPage
        title="Nueva clave emitida"
        summary={`Se emitió la versión ${issued.apiKey.version} de la clave de la aplicación «${application.name}», de ${fullName(user)}.${replaced}`}
        apiKey={issued.key}
        applicationHash={application.hash}
        version={issued.apiKey.version}
      />,
    );
  });

  return routes;
}
